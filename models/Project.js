import mongoose from "mongoose";

// A group of chats. Each chat points to its project.
const ProjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },

  // Keys from lib/projects/projectOptions.js.
  icon: {
    type: String,
    required: true,
  },

  color: {
    type: String,
    required: true,
  },

  // Added to the system prompt of every chat in the project.
  instructions: {
    type: String,
    default: "",
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Project =
  mongoose.models.Project ||
  mongoose.model("Project", ProjectSchema);

export default Project;
