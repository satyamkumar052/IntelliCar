import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import ConnectionStatus from './ConnectionStatus';

export default function Dialog({ title, onClose, children, wide }) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} className={wide ? 'modal wide' : 'modal'} aria-label={title}
      onCancel={onClose} onClick={e => { if (e.target === dialog.current) onClose(); }}>
      <div className="modal-body">
        <button className="modal-close" aria-label="Close" onClick={onClose}><X size={21} /></button>
        {children}
        <ConnectionStatus />
      </div>
    </dialog>
  );
}
