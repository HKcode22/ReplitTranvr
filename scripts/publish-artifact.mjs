import {lstat,symlink} from 'node:fs/promises';
import {basename,dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function publishArtifact(stagePath,destinationPath){
  if(typeof stagePath!=='string'||typeof destinationPath!=='string'||!stagePath||!destinationPath)
    throw new Error('Stage and destination paths required');
  const stage=resolve(stagePath),dest=resolve(destinationPath);
  if(stage===dest||dirname(stage)!==dirname(dest))throw new Error('Stage and destination must be distinct siblings in the same parent');
  if(!(await lstat(stage)).isDirectory())throw new Error('Stage must be a real directory');
  try{
    // symlink creation is atomic and never replaces or nests under an existing path.
    await symlink(basename(stage),dest,'dir');
    return 'published';
  }catch(error){
    if(error.code==='EEXIST')return 'existing';
    throw error;
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv.length!==4){console.error('Usage: node scripts/publish-artifact.mjs STAGE DEST');process.exitCode=2;}
  else try{process.exitCode=(await publishArtifact(process.argv[2],process.argv[3]))==='published'?0:3;}
  catch(error){console.error('Artifact publication failed: '+error.message);process.exitCode=1;}
}
