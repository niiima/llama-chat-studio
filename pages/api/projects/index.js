import { dbConnect } from "../../../config/db.js";
import Project from "../../../models/Project.js";

import {
  DEFAULT_ICON,
  PROJECT_ICONS,
} from "../../../lib/projects/projectOptions.js";
import { readProject } from "../../../lib/projects/readProject.js";

export default async function handler(req, res) {
  try {
    await dbConnect();

    if (req.method === "GET") {
      const projects = await Project.find({})
        .sort({ createdAt: 1 })
        .lean();

      return res.status(200).json({
        success: true,
        projects,
      });
    }

    if (req.method === "POST") {
      const { fields, problem } = readProject({
        ...req.body,
        name: req.body?.name ?? "",
      });

      if (problem) {
        return res.status(400).json({
          success: false,
          message: problem,
        });
      }

      const icon = fields.icon || DEFAULT_ICON;

      const project = await Project.create({
        color: PROJECT_ICONS[icon],
        ...fields,
        icon,
      });

      return res.status(201).json({
        success: true,
        project,
      });
    }

    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  } catch (error) {
    console.error("/api/projects:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to process project request",
      error: error.message,
    });
  }
}
