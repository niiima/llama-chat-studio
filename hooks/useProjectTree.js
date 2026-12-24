import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "open-projects";

function readOpenProjects() {
  try {
    const ids = JSON.parse(localStorage.getItem(STORAGE_KEY));

    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

/*
 * The projects in the sidebar.
 *
 *   selectedId   the project in use, where a new chat goes. null:
 *                no project.
 *   expandedIds  the projects that show their chats
 */
export default function useProjectTree() {
  const [selectedId, setSelectedId] = useState(null);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [isRead, setIsRead] = useState(false);

  useEffect(() => {
    setExpandedIds(
      (previous) => new Set([...readOpenProjects(), ...previous])
    );
    setIsRead(true);
  }, []);

  useEffect(() => {
    if (!isRead) return;

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([...expandedIds])
      );
    } catch {
      // Storage is blocked. The projects still open.
    }
  }, [expandedIds, isRead]);

  const setExpanded = useCallback((projectId, isExpanded) => {
    setExpandedIds((previous) => {
      if (previous.has(projectId) === isExpanded) return previous;

      const next = new Set(previous);

      if (isExpanded) next.add(projectId);
      else next.delete(projectId);

      return next;
    });
  }, []);

  // Selects the project and shows its chats.
  const reveal = useCallback(
    (projectId) => {
      setSelectedId(projectId);

      if (projectId) setExpanded(projectId, true);
    },
    [setExpanded]
  );

  return { selectedId, expandedIds, setExpanded, reveal };
}
