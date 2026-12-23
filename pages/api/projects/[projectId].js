import mongoose from "mongoose";

import { dbConnect } from "../../../config/db.js";
import ChatSession from "../../../models/ChatSession.js";
import Project from "../../../models/Project.js";

import { readProject } from "../../../lib/projects/readProject.js";

export default async function handler(req, res) {
  const { projectId } = req.query;

  if (!mongoose.isObjectIdOrHexString(projectId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid project ID",
    });
  }

  const notFound = () =>
    res.status(404).json({
      success: false,
      message: "Project not found",
    });

  try {
    await dbConnect();

    if (req.method === "PATCH") {
      const { fields, problem } = readProject(req.body);

      if (problem) {
        return res.status(400).json({
          success: false,
          message: problem,
        });
      }

      const project = await Project.findByIdAndUpdate(
        projectId,
        { $set: fields },
        { returnDocument: "after", runValidators: true }
      ).lean();

      if (!project) return notFound();

      return res.status(200).json({
        success: true,
        project,
      });
    }

    // Deletes the project only. Its chats stay, without a project.
    if (req.method === "DELETE") {
      await ChatSession.updateMany(
        { projectId },
        { $set: { projectId: null } }
      );

      const deleted = await Project.findByIdAndDelete(projectId);

      if (!deleted) return notFound();

      return res.status(200).json({
        success: true,
      });
    }

    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  } catch (error) {
    console.error(`/api/projects/${projectId}:`, error);

    return res.status(500).json({
      success: false,
      message: "Failed to process project request",
      error: error.message,
    });
  }
}
