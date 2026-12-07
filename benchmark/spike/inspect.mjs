import * as ort from "onnxruntime-node";

const session = await ort.InferenceSession.create("./models/model_fp32.onnx", {
  executionProviders: ["cpu"],
});

console.log("inputs:", session.inputNames);
console.log("outputs:", session.outputNames);
console.log("inputMetadata:", JSON.stringify(session.inputMetadata, null, 2));
console.log("outputMetadata:", JSON.stringify(session.outputMetadata, null, 2));
