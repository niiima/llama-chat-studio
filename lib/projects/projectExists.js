import mongoose from "mongoose";

import Project from "../../models/Project.js";

// Needs an open database connection.
export async function projectExists(projectId) {
  return (
    mongoose.isObjectIdOrHexString(projectId) &&
    Boolean(await Project.exists({ _id: projectId }))
  );
}
