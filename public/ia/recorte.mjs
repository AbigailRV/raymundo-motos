import {InferenceSession, Tensor, env} from './ort.wasm.min.mjs';

env.wasm.numThreads=1;
env.wasm.wasmPaths=new URL('./',import.meta.url).href;

self.onmessage=async({data:rgba})=>{
  try{
    const lado=320,n=lado*lado;
    const entrada=new Float32Array(n*3);
    for(let i=0;i<n;i++){
      entrada[i]=(rgba[4*i]/255-.485)/.229;
      entrada[n+i]=(rgba[4*i+1]/255-.456)/.224;
      entrada[2*n+i]=(rgba[4*i+2]/255-.406)/.225;
    }
    const sesion=await InferenceSession.create(new URL('u2netp.onnx',import.meta.url).href,{executionProviders:['wasm']});
    const salida=sesion.outputNames[0];
    const resultado=await sesion.run({[sesion.inputNames[0]]:new Tensor('float32',entrada,[1,3,lado,lado])},[salida]);
    const mascara=resultado[salida].data;
    self.postMessage(mascara);
  }catch{self.postMessage(null)}
};
