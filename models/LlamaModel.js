import mongoose from "mongoose";

// A model that was added in the app. model/model.js has the others.
const LlamaModelSchema = new mongoose.Schema({
  name: { type: String, required: true },

  // Its id on the server. A chat saves this as currentEngine.
  key: { type: String, required: true },

  // Empty: the server in LLAMA_CPP_URL.
  url: { type: String, default: "" },

  maxTokens: { type: Number, required: true },

  createdAt: { type: Date, default: Date.now },
});

const LlamaModel =
  mongoose.models.LlamaModel ||
  mongoose.model("LlamaModel", LlamaModelSchema);

export default LlamaModel;
