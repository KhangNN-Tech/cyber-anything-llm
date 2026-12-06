import {
  useKnowledgeSidebar,
  useSourcesSidebar,
} from "../../ChatSidebar";

export default function KnowledgeMemoryRow({ onClose }) {
  const { toggleSidebar } = useKnowledgeSidebar();
  const { closeSidebar } = useSourcesSidebar();

  function handleClick() {
    closeSidebar();
    toggleSidebar();
    onClose();
  }

  return (
    <div
      onClick={handleClick}
      className="flex items-center justify-between px-2 py-1 rounded cursor-pointer hover:bg-zinc-700 light:hover:bg-slate-200"
    >
      <span className="text-sm font-normal text-white light:text-slate-800">
        Knowledge Memory
      </span>
    </div>
  );
}
