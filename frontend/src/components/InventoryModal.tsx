import { useState } from 'react'
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Button, Form, Modal, Spinner } from 'react-bootstrap'
import type { Move } from '../game/types'

function SortableMove({
  move,
  index,
  removing,
  checked,
  onCheck,
}: {
  move: Move
  index: number
  removing: boolean
  checked: boolean
  onCheck: () => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: move.id, disabled: removing })

  return (
    <li
      ref={setNodeRef}
      className={`inventory-move${isDragging ? ' inventory-dragging' : ''}${checked ? ' inventory-marked' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="drag-handle"
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${move.name}`}
        disabled={removing}
      >
        <span aria-hidden="true">⠿</span>
      </button>
      <span className="inventory-index">{String(index + 1).padStart(2, '0')}</span>
      <span className="inventory-name">{move.name}</span>
      {removing && (
        <Form.Check
          type="checkbox"
          checked={checked}
          onChange={onCheck}
          aria-label={`Remove ${move.name}`}
        />
      )}
    </li>
  )
}

export function InventoryModal({
  initialMoves,
  saving,
  onSave,
  onClose,
}: {
  initialMoves: Move[]
  saving: boolean
  onSave: (moves: Move[]) => Promise<boolean>
  onClose: () => void
}) {
  const [moves, setMoves] = useState(initialMoves)
  const [mode, setMode] = useState<'add' | 'remove' | null>(null)
  const [firstName, setFirstName] = useState('')
  const [secondName, setSecondName] = useState('')
  const [marked, setMarked] = useState<string[]>([])
  const [saveError, setSaveError] = useState(false)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const changed =
    moves.length !== initialMoves.length ||
    moves.some((move, index) => move.id !== initialMoves[index]?.id)
  const normalizedNames = new Set(moves.map((move) => move.name.toLowerCase()))
  const names = [firstName.trim(), secondName.trim()]
  const canAdd =
    names.every((name) => name && !normalizedNames.has(name.toLowerCase())) &&
    names[0].toLowerCase() !== names[1].toLowerCase()

  function reorder({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    setMoves((current) =>
      arrayMove(
        current,
        current.findIndex((move) => move.id === active.id),
        current.findIndex((move) => move.id === over.id),
      ),
    )
  }

  function addPair() {
    if (!canAdd) return
    const pairId = Date.now()
    setMoves((current) => [
      ...current,
      ...names.map((name, index) => ({ id: `custom-${pairId}-${index}`, name })),
    ])
    setFirstName('')
    setSecondName('')
    setMode(null)
  }

  function markMove(id: string) {
    setMarked((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : current.length < 2
          ? [...current, id]
          : current,
    )
  }

  function removePair() {
    if (marked.length !== 2 || moves.length <= 3) return
    setMoves((current) => current.filter((move) => !marked.includes(move.id)))
    setMarked([])
    setMode(null)
  }

  async function save() {
    setSaveError(false)
    const success = await onSave(moves)
    if (success) onClose()
    else setSaveError(true)
  }

  return (
    <Modal
      show
      onHide={saving ? undefined : onClose}
      centered
      scrollable
      dialogClassName="gothic-dialog inventory-dialog"
      contentClassName="gothic-modal"
      aria-labelledby="inventory-modal-title"
    >
      <Modal.Header closeButton={!saving} closeVariant="white">
        <div>
          <p className="eyebrow modal-eyebrow">Customize the duel</p>
          <Modal.Title as="h2" id="inventory-modal-title">Inventory</Modal.Title>
        </div>
      </Modal.Header>
      <Modal.Body>
        <p className="modal-description">
          Moves come in pairs, so the count stays odd. Drag to arrange them.
        </p>
        <div className="inventory-subhead">
          <span>{moves.length} moves</span>
          <span>Odd count · minimum 3</span>
        </div>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}>
          <SortableContext
            items={moves.map((move) => move.id)}
            strategy={verticalListSortingStrategy}
          >
            <ol className="inventory-list">
              {moves.map((move, index) => (
                <SortableMove
                  key={move.id}
                  move={move}
                  index={index}
                  removing={mode === 'remove'}
                  checked={marked.includes(move.id)}
                  onCheck={() => markMove(move.id)}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
        {mode === 'add' ? (
          <Form
            className="inventory-form"
            onSubmit={(event) => {
              event.preventDefault()
              addPair()
            }}
          >
            <h3>Add two moves</h3>
            <div className="pair-inputs">
              <Form.Group controlId="first-move-name">
                <Form.Label>First move</Form.Label>
                <Form.Control
                  value={firstName}
                  maxLength={32}
                  placeholder="e.g. Raven"
                  onChange={(event) => setFirstName(event.target.value)}
                  autoFocus
                />
              </Form.Group>
              <Form.Group controlId="second-move-name">
                <Form.Label>Second move</Form.Label>
                <Form.Control
                  value={secondName}
                  maxLength={32}
                  placeholder="e.g. Lantern"
                  onChange={(event) => setSecondName(event.target.value)}
                />
              </Form.Group>
            </div>
            {firstName.trim() && secondName.trim() && !canAdd && (
              <p className="form-hint">Each move needs a unique name.</p>
            )}
            <div className="inventory-buttons">
              <Button variant="night" onClick={() => setMode(null)}>
                Cancel
              </Button>
              <Button variant="parchment" type="submit" disabled={!canAdd}>
                Add pair
              </Button>
            </div>
          </Form>
        ) : mode === 'remove' ? (
          <div className="inventory-form">
            <h3>Choose two moves</h3>
            <p className="form-hint" role="status">
              {marked.length} of 2 marked for removal.
            </p>
            <div className="inventory-buttons">
              <Button
                variant="night"
                onClick={() => {
                  setMarked([])
                  setMode(null)
                }}
              >
                Cancel
              </Button>
              <Button variant="parchment" disabled={marked.length !== 2} onClick={removePair}>
                Remove selected pair
              </Button>
            </div>
          </div>
        ) : (
          <div className="inventory-buttons">
            <Button
              variant="night"
              disabled={moves.length <= 3 || saving}
              onClick={() => setMode('remove')}
            >
              − Remove a pair
            </Button>
            <Button variant="night" disabled={saving} onClick={() => setMode('add')}>
              + Add a pair
            </Button>
          </div>
        )}
        {changed && (
          <p className="inventory-save-hint">Saving this inventory starts a new match.</p>
        )}
        {saveError && (
          <p className="form-hint result-text-loss" role="alert">
            The inventory could not be saved. Try again.
          </p>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="night" disabled={saving} onClick={onClose}>
          Close
        </Button>
        <Button
          variant="parchment"
          disabled={!changed || saving || mode !== null}
          onClick={() => void save()}
        >
          {saving && <Spinner size="sm" animation="border" className="me-2" />}Save &amp; start new
          game
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
