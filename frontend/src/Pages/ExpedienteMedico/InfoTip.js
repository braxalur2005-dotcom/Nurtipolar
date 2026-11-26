import React, { useEffect, useRef, useState } from 'react';
import { FiInfo } from 'react-icons/fi';

// Icono de información: al tocarlo sube una ventanita desde el icono con una explicación sencilla.
export default function InfoTip({ title, text }) {
  const containerRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    function handlePointerDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) setIsOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!text) return null;

  return (
    <span className="info-tip" ref={containerRef}>
      <button
        aria-expanded={isOpen}
        aria-label="Más información sobre este campo"
        className="info-tip-button"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <FiInfo aria-hidden="true" />
      </button>
      {isOpen && (
        <span className="info-tip-popover" role="dialog" aria-label="Ayuda sobre este campo">
          <strong>¿Qué debo escribir?</strong>
          <span>{text}</span>
        </span>
      )}
    </span>
  );
}
