"use client";

import { useState } from "react";
import type { getRoomSettings } from "@/lib/admin";
import { saveRoomAction, saveRoomTypeAction } from "@/lib/actions/settings";
import { ROOM_STATUS_LABELS } from "@/lib/labels";
import { centavosToPesoInput, formatCentavos } from "@/lib/money";
import { Field, StatusPill, btnInfoClass, inputClass, selectClass } from "@/components/ui";
import {
  ActiveCheck,
  ActivePill,
  AdminSectionHeader,
  EditorForm,
  EmptyNote,
  Row,
  Toast,
  panelClass,
  useToast,
} from "./editor";

type RoomSettingsData = Awaited<ReturnType<typeof getRoomSettings>>;

function RoomTypeFields({
  prefix,
  roomType,
}: {
  prefix: string;
  roomType?: RoomSettingsData["roomTypes"][number];
}) {
  return (
    <>
      {roomType ? <input type="hidden" name="id" value={roomType.id} /> : null}
      <Field label="Name" htmlFor={`${prefix}-name`} className="w-full sm:w-40">
        <input
          id={`${prefix}-name`}
          name="name"
          required
          placeholder="e.g. Deluxe"
          defaultValue={roomType?.name}
          className={inputClass}
        />
      </Field>
      <Field label="Capacity (guests)" htmlFor={`${prefix}-capacity`} className="w-28">
        <input
          id={`${prefix}-capacity`}
          name="capacity"
          type="number"
          min={1}
          max={20}
          required
          defaultValue={roomType?.capacity ?? 2}
          className={inputClass}
        />
      </Field>
      <Field label="Extra bed (₱)" htmlFor={`${prefix}-bed`} className="w-32">
        <input
          id={`${prefix}-bed`}
          name="extraBedFee"
          inputMode="decimal"
          required
          defaultValue={centavosToPesoInput(roomType?.extraBedFeeCentavos ?? 0)}
          className={inputClass}
        />
      </Field>
      <Field label="Extra person (₱)" htmlFor={`${prefix}-person`} className="w-32">
        <input
          id={`${prefix}-person`}
          name="extraPersonFee"
          inputMode="decimal"
          required
          defaultValue={centavosToPesoInput(roomType?.extraPersonFeeCentavos ?? 0)}
          className={inputClass}
        />
      </Field>
      <Field label="Description" htmlFor={`${prefix}-desc`} className="min-w-[200px] flex-1">
        <input
          id={`${prefix}-desc`}
          name="description"
          defaultValue={roomType?.description ?? ""}
          className={inputClass}
        />
      </Field>
      <ActiveCheck id={`${prefix}-active`} defaultChecked={roomType?.active ?? true} />
    </>
  );
}

function RoomFields({
  prefix,
  room,
  roomTypes,
}: {
  prefix: string;
  room?: RoomSettingsData["rooms"][number];
  roomTypes: { id: string; name: string }[];
}) {
  return (
    <>
      {room ? <input type="hidden" name="id" value={room.id} /> : null}
      <Field label="Room number" htmlFor={`${prefix}-number`} className="w-32">
        <input
          id={`${prefix}-number`}
          name="number"
          required
          placeholder="101"
          defaultValue={room?.number}
          className={inputClass}
        />
      </Field>
      <Field label="Floor" htmlFor={`${prefix}-floor`} className="w-24">
        <input
          id={`${prefix}-floor`}
          name="floor"
          type="number"
          min={0}
          max={99}
          required
          defaultValue={room?.floor ?? 1}
          className={inputClass}
        />
      </Field>
      <Field label="Room type" htmlFor={`${prefix}-type`} className="w-40">
        <select
          id={`${prefix}-type`}
          name="roomTypeId"
          required
          defaultValue={room?.roomTypeId ?? roomTypes[0]?.id ?? ""}
          className={selectClass}
        >
          {roomTypes.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Notes" htmlFor={`${prefix}-notes`} className="min-w-[200px] flex-1">
        <input id={`${prefix}-notes`} name="notes" defaultValue={room?.notes ?? ""} className={inputClass} />
      </Field>
      <ActiveCheck id={`${prefix}-active`} defaultChecked={room?.active ?? true} />
    </>
  );
}

export function RoomsClient({ data }: { data: RoomSettingsData }) {
  const { roomTypes, rooms } = data;
  const { toast, showToast } = useToast();
  const [editing, setEditing] = useState<Record<string, string | null>>({});
  const roomTypeOptions = roomTypes.map((roomType) => ({ id: roomType.id, name: roomType.name }));

  const openEditor = (section: string, id: string) => setEditing((current) => ({ ...current, [section]: id }));
  const closeEditor = (section: string) => setEditing((current) => ({ ...current, [section]: null }));
  const savedEditor = (section: string, message: string) => () => {
    closeEditor(section);
    showToast(message);
  };

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <AdminSectionHeader
          title="Room types"
          count={roomTypes.length}
          hint="Room types group rooms and set capacity plus extra bed and extra person fees."
        />
        <div className={panelClass}>
          <p className="mb-3 text-sm font-semibold text-ink-900">Add a room type</p>
          <EditorForm
            action={saveRoomTypeAction}
            submitLabel="Add room type"
            submitClassName={btnInfoClass}
            resetOnSuccess
            onSaved={() => showToast("Room type added")}
          >
            <RoomTypeFields prefix="new-rt" />
          </EditorForm>
        </div>
        {roomTypes.length === 0 ? (
          <EmptyNote>No room types yet. Add one above, for example Standard or Deluxe.</EmptyNote>
        ) : (
          <ul className="flex flex-col gap-2">
            {roomTypes.map((roomType) => {
              const isEditing = editing.roomTypes === roomType.id;
              return (
                <Row
                  key={roomType.id}
                  editing={isEditing}
                  onEdit={() => openEditor("roomTypes", roomType.id)}
                  summary={
                    <>
                      {roomType.name}
                      <ActivePill active={roomType.active} />
                    </>
                  }
                  meta={`Sleeps ${roomType.capacity} · Extra bed ${formatCentavos(roomType.extraBedFeeCentavos)} · Extra person ${formatCentavos(roomType.extraPersonFeeCentavos)} · ${roomType._count.rooms} room${roomType._count.rooms === 1 ? "" : "s"} · ${roomType._count.ratePlans} rate plan${roomType._count.ratePlans === 1 ? "" : "s"}`}
                  editor={
                    <EditorForm
                      action={saveRoomTypeAction}
                      submitLabel="Save changes"
                      onSaved={savedEditor("roomTypes", `${roomType.name} updated`)}
                      onCancel={() => closeEditor("roomTypes")}
                    >
                      <RoomTypeFields prefix={`rt-${roomType.id}`} roomType={roomType} />
                    </EditorForm>
                  }
                />
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <AdminSectionHeader
          title="Rooms"
          count={rooms.length}
          hint="Each room belongs to a room type. Turn a room off to hide it from new bookings without deleting its history."
        />
        {roomTypes.length === 0 ? (
          <EmptyNote>Add a room type first, then create rooms.</EmptyNote>
        ) : (
          <div className={panelClass}>
            <p className="mb-3 text-sm font-semibold text-ink-900">Add a room</p>
            <EditorForm
              action={saveRoomAction}
              submitLabel="Add room"
              submitClassName={btnInfoClass}
              resetOnSuccess
              onSaved={() => showToast("Room added")}
            >
              <RoomFields prefix="new-room" roomTypes={roomTypeOptions} />
            </EditorForm>
          </div>
        )}
        {roomTypes.length > 0 && rooms.length === 0 ? (
          <EmptyNote>No rooms yet. Add one above, for example room 101.</EmptyNote>
        ) : null}
        {rooms.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {rooms.map((room) => {
              const isEditing = editing.rooms === room.id;
              return (
                <Row
                  key={room.id}
                  editing={isEditing}
                  onEdit={() => openEditor("rooms", room.id)}
                  summary={
                    <>
                      Room {room.number}
                      <StatusPill status={room.status} label={ROOM_STATUS_LABELS[room.status]} />
                      <ActivePill active={room.active} />
                    </>
                  }
                  meta={`Floor ${room.floor} · ${room.roomType.name}${room.notes ? ` · ${room.notes}` : ""}`}
                  editor={
                    <EditorForm
                      action={saveRoomAction}
                      submitLabel="Save changes"
                      onSaved={savedEditor("rooms", `Room ${room.number} updated`)}
                      onCancel={() => closeEditor("rooms")}
                    >
                      <RoomFields prefix={`room-${room.id}`} room={room} roomTypes={roomTypeOptions} />
                    </EditorForm>
                  }
                />
              );
            })}
          </ul>
        ) : null}
      </section>

      <Toast toast={toast} />
    </div>
  );
}
