import mongoose from "mongoose";

// A file that was sent with a message, see lib/files/fileRules.js.
const FileSchema = new mongoose.Schema(
  {
    kind: { type: String, required: true, enum: ["image", "text"] },
    name: { type: String, required: true },

    // An image as a data URL, or the text of a text file or PDF.
    data: { type: String },
    text: { type: String },

    // Room it takes in the model's context, as an estimate.
    tokens: { type: Number, default: 0 },

    // Only of a PDF.
    pages: { type: Number },
  },
  {
    _id: false,
  }
);

const MessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: true,
      enum: ["user", "assistant", "system"],
    },

    // Can be empty in a message with files.
    content: {
      type: String,
      default: "",
      required() {
        return !this.files?.length;
      },
    },

    files: {
      type: [FileSchema],
      default: [],
    },

    timestamp: {
      type: Date,
      default: Date.now,
    },

    // Only meaningful for assistant messages.
    // Records the engine that actually generated the response.
    engine: {
      type: String,
      default: null,
    },

    reasoning: {
      type: String,
      default: "",
    },

    // Why an answer is not complete: "length", "error" or null.
    cutOff: {
      type: String,
      enum: ["length", "error", null],
      default: null,
    },
  },
  {
    _id: true,
  }
);

const ChatSettingsSchema = new mongoose.Schema(
  {
    systemPrompt: {
      type: String,
      default: "",
    },

    temperature: {
      type: Number,
      default: 0.6,
    },

    top_p: {
      type: Number,
      default: 0.95,
    },

    top_k: {
      type: Number,
      default: 40,
    },

    frequency_penalty: {
      type: Number,
      default: 0,
    },

    presence_penalty: {
      type: Number,
      default: 0,
    },

    max_response_tokens: {
      type: Number,
      default: 2048,
    },

    // The context size. null: that of the model.
    max_tokens: {
      type: Number,
      default: null,
    },

    mode: {
      type: String,
      default: "",
    },

    act: {
      type: String,
      default: "",
    },
    
    // Whether the model should generate reasoning.
    enableThinking: {
      type: Boolean,
      default: true,
    },

    // Whether saved reasoning should currently be visible in the UI.
    showReasoning: {
      type: Boolean,
      default: true,
    },
  },
  {
    _id: false,
  }
);

// Where an imported chat comes from.
const SourceSchema = new mongoose.Schema(
  {
    // "claude"
    app: { type: String, required: true },

    // Its id there, to find it again in a newer export.
    id: { type: String, required: true },

    // When it was last used there, and how many messages it had.
    updatedAt: { type: Date, default: null },
    messages: { type: Number, default: 0 },
  },
  {
    _id: false,
  }
);

const ChatSessionSchema = new mongoose.Schema({
  title: {
    type: String,
    default: "New Chat",
  },

  // Kept at the top of the sidebar.
  pinned: {
    type: Boolean,
    default: false,
  },

  // Out of the main list, in the archive.
  archived: {
    type: Boolean,
    default: false,
  },

  // null: not in a project.
  projectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Project",
    default: null,
    index: true,
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },

  updatedAt: {
    type: Date,
    default: Date.now,
    index: true,
  },

  // Engine selected for the next response.
  currentEngine: {
    type: String,
    required: true,
  },

  settings: {
    type: ChatSettingsSchema,
    default: () => ({}),
  },

  messages: {
    type: [MessageSchema],
    default: [],
  },

  // null: started in this app.
  source: {
    type: SourceSchema,
    default: null,
  },
});

ChatSessionSchema.index({ "source.id": 1 });

const ChatSession =
  mongoose.models.ChatSession ||
  mongoose.model("ChatSession", ChatSessionSchema);

export default ChatSession;