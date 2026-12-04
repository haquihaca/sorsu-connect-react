import Modal from './Modal'

interface Props {
  open: boolean
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({ open, title, message, confirmText = 'Confirm', cancelText = 'Cancel', danger, onConfirm, onCancel }: Props) {
  return (
    <Modal open={open} onClose={onCancel} labelledBy="confirm-title">
      <h2 id="confirm-title" style={{ fontSize: '1.2rem' }}>{title}</h2>
      <p className="muted">{message}</p>
      <div className="modal-actions" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-light" onClick={onCancel}>{cancelText}</button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>{confirmText}</button>
      </div>
    </Modal>
  )
}