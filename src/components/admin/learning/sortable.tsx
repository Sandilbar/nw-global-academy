"use client";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { iconBtnCls } from "./styles";

const screenReaderInstructions = {
  draggable:
    "Tekan spasi atau Enter untuk mulai memindahkan. Gunakan panah atas/bawah untuk memindahkan, lalu spasi atau Enter untuk menaruh. Tekan Escape untuk membatalkan.",
};

function announcements(labelOf: (id: string) => string): Announcements {
  return {
    onDragStart: ({ active }) => `Memindahkan ${labelOf(String(active.id))}.`,
    onDragOver: ({ active, over }) => (over ? `${labelOf(String(active.id))} berada di posisi ${labelOf(String(over.id))}.` : undefined),
    onDragEnd: ({ active, over }) => (over ? `${labelOf(String(active.id))} ditaruh di posisi ${labelOf(String(over.id))}.` : `${labelOf(String(active.id))} dilepas.`),
    onDragCancel: ({ active }) => `Pemindahan ${labelOf(String(active.id))} dibatalkan.`,
  };
}

/** Vertical sortable list (drag-and-drop with pointer + keyboard). `onReorder` receives the new array. */
export function SortableList<T extends { id: string }>({
  id,
  items,
  onReorder,
  labelOf,
  children,
  disabled,
}: {
  /** stable id (avoids SSR/CSR aria id mismatches) */
  id: string;
  items: T[];
  onReorder: (next: T[]) => void;
  labelOf?: (item: T) => string;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const label = (key: string) => {
    const idx = items.findIndex((i) => i.id === key);
    if (idx < 0) return "item";
    return labelOf ? `${labelOf(items[idx])} (urutan ${idx + 1})` : `item ${idx + 1}`;
  };
  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (disabled || !over || active.id === over.id) return;
    const from = items.findIndex((i) => i.id === active.id);
    const to = items.findIndex((i) => i.id === over.id);
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(items, from, to));
  }
  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ screenReaderInstructions, announcements: announcements(label) }}
    >
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy} disabled={disabled}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

/** One sortable row. Render-prop receives the drag handle element. */
export function SortableItem({
  id,
  className,
  handleLabel = "Seret untuk mengubah urutan",
  children,
}: {
  id: string;
  className?: string;
  handleLabel?: string;
  children: (ctx: { handle: React.ReactNode; isDragging: boolean }) => React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label={handleLabel}
      title={handleLabel}
      className={cn(iconBtnCls, "cursor-grab touch-none text-muted active:cursor-grabbing")}
    >
      <GripVertical className="size-4" aria-hidden />
    </button>
  );
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition, position: "relative", zIndex: isDragging ? 20 : undefined }}
      className={cn(className, isDragging && "shadow-lift ring-2 ring-royal-600/30")}
    >
      {children({ handle, isDragging })}
    </li>
  );
}

/** Keyboard/click fallback for reordering. */
export function MoveButtons({
  index,
  count,
  onMove,
  disabled,
  label = "item",
}: {
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <span className="inline-flex">
      <button type="button" className={iconBtnCls} disabled={disabled || index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Naikkan ${label}`} title="Naikkan">
        <ArrowUp className="size-4" aria-hidden />
      </button>
      <button type="button" className={iconBtnCls} disabled={disabled || index === count - 1} onClick={() => onMove(index, index + 1)} aria-label={`Turunkan ${label}`} title="Turunkan">
        <ArrowDown className="size-4" aria-hidden />
      </button>
    </span>
  );
}

export { arrayMove };
