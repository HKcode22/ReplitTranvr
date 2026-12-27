#!/usr/bin/env python3
"""Human-only anonymous advisor prioritization with genuine saved BTS weights.

This is a FIVE-CASE SYNTHETIC RESEARCH DEMONSTRATION, not real alerts. It
uses no actual booking, PNR, provider, actual aircraft tail, or unqualified
live source. The default logistic ranking is an explicit illustrative
reference, NOT a promoted TravelPlex model or a calibrated T-2/T-6 claim.
"""
import argparse
import json
from pathlib import Path
from pilot_static_bundle_inference import (
    FAMILIES,read_verified_bundle,research_score_zip,validated_rows)

REFERENCE='logistic_sgd'
CRITICAL=('carrier','origin','dest')
MAX_CASES=5


def require(v,reason):
    if not v:
        raise ValueError('PILOT_SYNTHETIC_ADVISOR_REFUSED_'+reason)


def validate_cases(cases):
    require(type(cases) is list and 4<=len(cases)<=MAX_CASES,'FOUR_OR_FIVE_ANONYMOUS_CASES')
    seen=set()
    for case in cases:
        require(type(case) is dict and set(case)=={'caseId','tokens'} and
                type(case['caseId']) is str and
                len(case['caseId'])<=16 and
                case['caseId'].startswith('CASE-') and
                case['caseId'][5:].isdigit() and
                case['caseId'] not in seen,'NO_CUSTOMER_IDENTITIES_OR_DUPLICATES')
        seen.add(case['caseId'])
    validated_rows([case['tokens'] for case in cases])
    return cases


def make_research_queue(cases,readback,slots=2):
    """Label-blind fixed-capacity historical risk ranking and explicit abstain."""
    cases=validate_cases(cases)
    require(type(slots) is int and 1<=slots<=len(cases),'REVIEW_CAPACITY')
    rows=readback.get('scoreRows') if type(readback) is dict else None
    require(type(readback) is dict and
            readback.get('schema')=='travnr-pilot-static-weights-readback-v1' and
            readback.get('customerReady') is False and
            readback.get('qualifiedT2OrT6Prediction') is False and
            readback.get('liveAirlineWaiverOrInventoryVerified') is False and
            type(rows) is list and len(rows)==len(cases),'RESEARCH_PROVENANCE_OR_POPULATION')
    out=[]
    for case,scores in zip(cases,rows):
        missing=scores.get('unseenTrainCategories')
        contradictions=scores.get('nestedHeadDisagreements')
        cancel=scores.get('cancellation',{})
        material=scores.get('material_60',{})
        require(type(missing) is list and type(contradictions) is list and
            all(k in ('carrier','origin','dest','route','month','dow','hour',
                       'hourbin','distancebin') for k in missing) and
            all(k in FAMILIES or k in ('logistic_lightgbm_equal',
                'logistic_catboost_equal','logistic_xgboost_equal','all_four_equal')
                for k in contradictions) and
            type(cancel) is dict and type(material) is dict and
            set(cancel)==set(material) and
            set(FAMILIES).issubset(cancel),'FITTED_MODEL_SCORE_CONTRACT')
        blocked=[f'UNSEEN_TRAIN_{k.upper()}' for k in CRITICAL if k in missing]
        if contradictions:blocked.append('CONTRADICTORY_NESTED_TARGET_HEADS')
        scorable=not blocked
        risk=float(material[REFERENCE])
        # Only an internal relative ranking; no operational go/no-go decision.
        require(0<=risk<=1,'REFERENCE_RISK_INVALID')
        out.append({'caseId':case['caseId'],
            'status':'SYNTHETIC_RESEARCH_RANKABLE' if scorable else 'HUMAN_VERIFICATION_NO_MODEL_PRIORITY',
            # Research unsupported or contradictory inputs must never expose
            # a plausible looking low probability as a customer decision.
            'historicalCancellationProbability':float(cancel[REFERENCE]) if scorable else None,
            'historicalMaterial60Probability':risk if scorable else None,
            'referenceModelFamily':REFERENCE,
            'unseenTrainingCategories':missing,
            'nestedTargetHeadDisagreements':contradictions,
            'manualVerificationReasons':blocked,
            'researchSourceOriginalIssueAndReceiveQualified':False,
            'realTimeRiskOrWaiverVerified':False,
            'travelerMessageAllowed':False})
    eligible=sorted((r for r in out if r['status']=='SYNTHETIC_RESEARCH_RANKABLE'),
                    key=lambda r:(-r['historicalMaterial60Probability'],r['caseId']))
    selected={x['caseId'] for x in eligible[:slots]}
    # Head-to-head model-family selection disagreement is input sensitivity,
    # NOT proof of outcome accuracy. All peers rank the identical supported
    # members and no target labels are available for weight optimization.
    index={r['caseId']:i for i,r in enumerate(out)}
    family_top={}
    for family in FAMILIES:
        order=sorted(eligible,key=lambda r:(
            -float(rows[index[r['caseId']]]['material_60'][family]),r['caseId']))
        family_top[family]=[r['caseId'] for r in order[:slots]]
    for r in out:
        r['selectedForIllustrativeResearchReview']=r['caseId'] in selected
        r['selectedByFourOriginalFamilyRankers']=[
            key for key in FAMILIES if r['caseId'] in family_top[key]]
    return {'schema':'travnr-pilot-synthetic-real-weights-advisor-queue-v1',
        'status':'ANONYMOUS_HUMAN_ONLY_RESEARCH_NO_TRAVELPLEX_LIVE_RIGHTS',
        'sourceModelReportSha256':readback['modelReportSha256'],
        'sourceModelWorkflowSha':readback['modelWorkflowSourceSha'],
        'reviewPopulation':len(out),'predeclaredIllustrativeReviewSlots':slots,
        'researchRankableCases':len(eligible),
        'modelAbstainedCases':len(out)-len(eligible),
        'illustrativeSlotsFilled':len(selected),
        'unfilledSlots':slots-len(selected),
        'referenceModelFamily':REFERENCE,
        'selectionRule':'Top material60 logistic historic score among training-category supported noncontradictory synthetic cases; identity tie break',
        'familyTopCaseIds':family_top,
        'historicalScoresAreNotOriginalCutoffObservations':True,
        'outcomeLabelsUsedInRanking':False,
        'sourceQualifiedT2T6':False,'customerReady':False,
        'waiverFareSeatPolicyVerified':False,
        'actualTravelerContactApproved':False,
        'bookingOrTicketIssuanceEnabled':False,
        'cases':sorted(out,key=lambda r:r['caseId'])}


def research_review_zip(zip_path,cases,sha,slots=2):
    validated=validate_cases(cases)
    readback=research_score_zip(zip_path,[x['tokens'] for x in validated],sha)
    return make_research_queue(validated,readback,slots)


def main():
    ap=argparse.ArgumentParser(description='No-PII research-only saved-model five-case advisor queue')
    ap.add_argument('artifact_zip',type=Path)
    ap.add_argument('anonymous_cases_json',type=Path)
    ap.add_argument('--expect-report-sha',required=True)
    ap.add_argument('--slots',type=int,default=2)
    args=ap.parse_args()
    cases=json.loads(args.anonymous_cases_json.read_text())
    print(json.dumps(research_review_zip(args.artifact_zip,cases,args.expect_report_sha,args.slots),
        indent=2,allow_nan=False))


if __name__=='__main__':main()
