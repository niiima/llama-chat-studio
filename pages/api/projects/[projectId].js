import mongoose from "mongoose";

import { dbConnect } from "../../../config/db.js";
import Project from "../../../models/Project.js";

import { deleteProject } from "../../../lib/projects/deleteProject.js";
import { readProject } from "../../../lib/projects/readProject.js";
import { sendError } from "../../../lib/db/sendError.js";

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

    // Deletes the project and its chats. Body: { name, chatCount }
    if (req.method === "DELETE") {
      const { chatIds, status, problem } = await deleteProject(
        projectId,
        req.body
      );

      if (problem) {
        return res.status(status).json({
          success: false,
          code: "deletion_refused",
          message: problem,
        });
      }

      return res.status(200).json({
        success: true,
        chatIds,
      });
    }

    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  } catch (error) {
    return sendError(
      res,
      `/api/projects/${projectId}`,
      error,
      "Failed to process project request"
    );
  }
}
