export interface OriginalWavePermit{
 readonly manifestSha256:string;
 readonly expectedSourcePopulationQueryId:string;
 readonly expectedSourceResponseSha256:string;
}
export declare function createOriginalWaveCoordinator():{
 withSourceOriginals<T>(permits:readonly OriginalWavePermit[],work:()=>Promise<T>):Promise<T>;
};
