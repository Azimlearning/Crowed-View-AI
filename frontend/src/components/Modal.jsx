import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

const Modal = ({ title, label, icon, onClose, children }) => {
  const close = useRef(null);
  useEffect(() => close.current?.focus(), []);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          {icon}
          <h2>{title}</h2>
          <button ref={close} className="modal-close" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export default Modal;
