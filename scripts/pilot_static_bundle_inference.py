#!/usr/bin/env python3
"""Offline-only saved 21-month BTS model readback; no T-minus/customer claim."""
import argparse
import hashlib
import json
import math
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile
import numpy as np
import pandas as pd
from scipy.sparse import csr_matrix
from scipy.special import expit,logit
from pilot_unknown_tail_fusion import fixed_fusions

FEATURES=('carrier','origin','dest','route','month','dow','hour','hourbin','distancebin')
HEADS=('cancellation','material_60')
FAMILIES=('logistic_sgd','lightgbm','catboost','xgboost')
EXTENSIONS={'logistic_sgd':'.npz','lightgbm':'.txt','catboost':'.cbm','xgboost':'.json'}
ARTIFACT_FILES={'report.json','logistic-xgboost-category-dictionary.json',
    *(h+'-'+m+EXTENSIONS[m] for h in HEADS for m in FAMILIES)}


def require(v,code):
    if not v:raise ValueError('PILOT_RESEARCH_BUNDLE_REFUSED_'+code)


def read_verified_bundle(zip_path,expected_report_sha256):
    """Never extract untrusted paths; pin original report and 8 model hashes."""
    require(type(expected_report_sha256) is str and
        len(expected_report_sha256)==64 and
        all(c in '0123456789abcdef' for c in expected_report_sha256),
        'EXPECTED_REPORT_SHA_REQUIRED')
    require(Path(zip_path).is_file(),'MISSING_ZIP')
    with ZipFile(zip_path) as archive:
        info=archive.infolist()
        require(len(info)==len(ARTIFACT_FILES) and
                {x.filename for x in info}==ARTIFACT_FILES,
                'UNEXPECTED_OR_MISSING_FILES')
        require(all(not x.is_dir() and x.file_size<=60_000_000 and
                    x.compress_size<=60_000_000 for x in info),
                'OVERSIZE_BUNDLE')
        files={x.filename:archive.read(x) for x in info}
    require(hashlib.sha256(files['report.json']).hexdigest()==expected_report_sha256,
            'TRUST_PIN_REPORT_SHA_MISMATCH')
    report=json.loads(files['report.json'])
    dictionary=json.loads(files['logistic-xgboost-category-dictionary.json'])
    require(report.get('schema') in
        ('travnr-pilot-unknown-tail-fallback-matched-21month-v1',
         'travnr-pilot-unknown-tail-fallback-matched-21month-v2') and
        report.get('status')=='FOUR_REAL_FITS_PER_TWO_TARGETS_STATIC_UNKNOWN_TAIL_RESEARCH_ONLY',
        'REPORT_SCHEMA')
    require(report.get('customerReady') is False and
        report.get('commercialPromotionAllowed') is False and
        report.get('newIndependentHoldoutAccuracy') is False and
        report.get('noIndependentAsOfAircraftOrPublishedScheduleReceipts') is True and
        report.get('originalSource',{}).get('staticInputColumns')==list(FEATURES),
        'UNQUALIFIED_SOURCE_OR_PROMOTION')
    require(report.get('algorithmFamilies')==list(FAMILIES) and
        set(report.get('heads',{}))==set(HEADS),'MODEL_FAMILIES')
    require(dictionary.get('schema')=='travnr-pilot-train-only-static-category-dictionary-v1'
        and dictionary.get('featureNames')==list(FEATURES)
        and dictionary.get('customerReady') is False
        and dictionary.get('noPostflightOrTail') is True,'DICTIONARY_SOURCE')
    categories=dictionary.get('categories',{})
    require(set(categories)==set(FEATURES) and all(
        isinstance(categories[k],list) and len(categories[k])>0 and
        len(set(categories[k]))==len(categories[k]) and
        all(type(v) is str and 0<len(v)<=64 for v in categories[k])
        for k in FEATURES),'TRAIN_ONLY_CATEGORIES')
    for head in HEADS:
        models=report['heads'][head].get('models',{})
        require(set(models)==set(FAMILIES),'MISSING_HEAD_WEIGHTS')
        for name in FAMILIES:
            rec=models[name]
            filename=rec.get('modelFile')
            require(filename==head+'-'+name+EXTENSIONS[name] and
                len(rec.get('modelSha256',''))==64 and
                hashlib.sha256(files[filename]).hexdigest()==rec['modelSha256'],
                'FITTED_MODEL_SHA_'+head+'_'+name)
            require(rec.get('noTailOrDynamicPostflightPredictors') is True and
                rec.get('customerReady') is False and
                type(rec.get('calibrationInterceptOnly')) in (int,float) and
                math.isfinite(rec['calibrationInterceptOnly']),
                'CALIBRATION_OR_SOURCE_'+head+'_'+name)
    return files,report,categories


def validated_rows(rows):
    require(type(rows) is list and 0<len(rows)<=1000,'ROW_COUNT')
    def number(v,lo,hi):
        return v.isascii() and v.isdecimal() and str(int(v))==v and lo<=int(v)<=hi
    for row in rows:
        require(type(row) is dict and set(row)==set(FEATURES) and
            all(type(row[k]) is str and 0<len(row[k])<=64 for k in FEATURES),
            'STATIC_FEATURES_ONLY_NO_PII_OR_OUTCOME')
        require(len(row['carrier']) in (2,3) and row['carrier'].isascii() and
            row['carrier'].isalnum() and row['carrier'].upper()==row['carrier'] and
            all(len(row[k])==3 and row[k].isascii() and row[k].isalpha() and
                row[k].upper()==row[k] for k in ('origin','dest')) and
            row['origin']!=row['dest'] and
            row['route']==row['origin']+'-'+row['dest'] and
            number(row['month'],1,12) and number(row['dow'],0,6) and
            number(row['hour'],0,23) and number(row['hourbin'],0,5) and
            int(row['hourbin'])==int(row['hour'])//4 and
            (row['distancebin']=='missing' or
             number(row['distancebin'],0,1000000)),
            'INVALID_STATIC_TIME_OR_ROUTE')
    return rows


def encode_train_dictionary(rows,categories):
    """Match frozen training-only sklearn OneHotEncoder column ordering."""
    offsets={};width=0
    for field in FEATURES:
        offsets[field]={value:width+i for i,value in enumerate(categories[field])}
        width+=len(categories[field])
    ri=[];ci=[];unseen=[]
    for idx,row in enumerate(rows):
        missing=[]
        for field in FEATURES:
            col=offsets[field].get(row[field])
            if col is None:missing.append(field)
            else:ri.append(idx);ci.append(col)
        unseen.append(missing)
    return csr_matrix((np.ones(len(ri),dtype=np.float32),(ri,ci)),
                      shape=(len(rows),width)),unseen


def calibrated(raw,shift):
    values=np.asarray(raw,dtype=float)
    require(values.ndim==1 and np.isfinite(values).all() and
            ((values>=0)&(values<=1)).all(),'RAW_SCORE_RANGE')
    return expit(logit(np.clip(values,1e-6,1-1e-6))+shift)


def research_score_zip(zip_path,rows,expected_report_sha256):
    rows=validated_rows(rows)
    files,report,categories=read_verified_bundle(zip_path,expected_report_sha256)
    X,unseen=encode_train_dictionary(rows,categories)
    cat_rows=pd.DataFrame(rows,columns=FEATURES).astype(str)
    scored={}
    for head in HEADS:
        models={}
        for name in FAMILIES:
            rec=report['heads'][head]['models'][name]
            original=files[rec['modelFile']]
            if name=='logistic_sgd':
                with np.load(BytesIO(original),allow_pickle=False) as data:
                    coef=data['coef'];intercept=data['intercept'];classes=data['classes']
                require(coef.shape==(1,X.shape[1]) and intercept.shape==(1,) and
                        np.array_equal(classes,np.array([0,1])),'LOGISTIC_SHAPE')
                raw=expit(np.asarray(X.dot(coef.T)).ravel()+float(intercept[0]))
            elif name=='lightgbm':
                from lightgbm import Booster
                raw=np.asarray(Booster(model_str=original.decode('utf-8')).predict(X),
                               dtype=float)
            elif name=='catboost':
                from catboost import CatBoostClassifier
                from tempfile import TemporaryDirectory
                with TemporaryDirectory(prefix='pilot-static-research-') as tmp:
                    path=Path(tmp)/'model.cbm';path.write_bytes(original)
                    model=CatBoostClassifier();model.load_model(str(path))
                    raw=np.asarray(model.predict_proba(cat_rows)[:,1],dtype=float)
            else:
                import xgboost as xgb
                model=xgb.Booster();model.load_model(bytearray(original))
                raw=np.asarray(model.predict(xgb.DMatrix(X)),dtype=float)
            require(raw.shape==(len(rows),),'FITTED_SCORE_SHAPE')
            models[name]=calibrated(raw,rec['calibrationInterceptOnly'])
        models.update(fixed_fusions(models))
        scored[head]=models
    outputs=[]
    for i in range(len(rows)):
        cancel={name:float(v[i]) for name,v in scored['cancellation'].items()}
        material={name:float(v[i]) for name,v in scored['material_60'].items()}
        crossing=[name for name in cancel if cancel[name]>material[name]+1e-10]
        outputs.append({'unseenTrainCategories':unseen[i],
            'nestedHeadDisagreements':crossing,
            'cancellation':cancel,'material_60':material})
    return {'schema':'travnr-pilot-static-weights-readback-v1',
        'status':'RESEARCH_ONLY_NO_ORIGINAL_T_MINUS_RECEIPTS_NO_TRAVELPLEX_RELEASE',
        'modelReportSha256':hashlib.sha256(files['report.json']).hexdigest(),
        'modelWorkflowSourceSha':report['workflowHeadSha'],
        'staticFeatureNames':list(FEATURES),'comparisonAlreadyViewed':True,
        'customerReady':False,'qualifiedT2OrT6Prediction':False,
        'liveAirlineWaiverOrInventoryVerified':False,'scoreRows':outputs}


def main():
    ap=argparse.ArgumentParser(description='Anonymous genuine saved-weight research readback')
    ap.add_argument('artifact_zip',type=Path)
    ap.add_argument('static_rows_json',type=Path)
    ap.add_argument('--expect-report-sha',required=True)
    args=ap.parse_args()
    rows=json.loads(args.static_rows_json.read_text())
    result=research_score_zip(args.artifact_zip,rows,args.expect_report_sha)
    print(json.dumps(result,indent=2,allow_nan=False))


if __name__=='__main__':main()
