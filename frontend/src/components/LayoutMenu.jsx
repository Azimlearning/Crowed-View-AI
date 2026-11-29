import React, { useEffect, useState } from 'react';
import { Check, Edit2, Save, Trash2, X } from 'lucide-react';
import { backend } from '../api';
import { blankSeat, newSeatId } from '../seatUtils';

/** Saved seating layouts: load into the editor, save, overwrite, rename and delete. */
const LayoutMenu = ({ currentZones, onLoad, onNotice, onError, onClose }) => {
  const [profiles, setProfiles] = useState([]);
  const [deleting, setDeleting] = useState(null);
  const [renaming, setRenaming] = useState(null); // { name, draft }

  const refresh = async () => setProfiles(await backend.listLayouts());

  const run = async (action, notice) => {
    try {
      await action();
      await refresh();
      if (notice) onNotice(notice);
    } catch (error) {
      onError(error.message);
    }
  };

  useEffect(() => {
    run(async () => {});
  }, []); // load once when the menu opens

  const saveNew = () => {
    const name = window.prompt('Name for this layout profile:')?.trim();
    if (name) run(() => backend.saveLayout(name, currentZones()), `Saved profile "${name}"`);
  };

  const load = async (name) => {
    try {
      const data = await backend.loadLayout(name);
      onLoad(data.zones.flatMap((zone) => zone.seats.map((seat) => blankSeat(seat, zone.name, seat.id || newSeatId()))));
      onNotice(`Loaded "${name}". Publish to apply it.`);
      onClose();
    } catch (error) {
      onError(error.message);
    }
  };

  const commitRename = () => {
    if (!renaming) return;
    const { name, draft } = renaming;
    setRenaming(null);
    if (draft.trim() && draft.trim() !== name) run(() => backend.renameLayout(name, draft.trim()), 'Profile renamed');
  };

  return (
    <div className="layout-menu">
      <button type="button" className="layout-menu__save" onClick={saveNew}>
        <Save size={14} /> Save current as profile
      </button>

      {profiles.map((name) => (
        <div key={name} className="layout-menu__row">
          {deleting === name ? (
            <>
              <span className="layout-menu__name">Delete {name}?</span>
              <button type="button" className="icon-btn icon-btn--danger" title="Confirm delete" onClick={() => { setDeleting(null); run(() => backend.deleteLayout(name), 'Profile deleted'); }}><Check size={14} /></button>
              <button type="button" className="icon-btn" title="Cancel" onClick={() => setDeleting(null)}><X size={14} /></button>
            </>
          ) : renaming?.name === name ? (
            <input
              className="layout-menu__input"
              value={renaming.draft}
              autoFocus
              onChange={(e) => setRenaming({ name, draft: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename();
                if (e.key === 'Escape') setRenaming(null);
              }}
              onBlur={commitRename}
            />
          ) : (
            <>
              <button type="button" className="layout-menu__name" onClick={() => load(name)}>Load: {name}</button>
              <button type="button" className="icon-btn" title="Rename profile" onClick={() => setRenaming({ name, draft: name })}><Edit2 size={13} /></button>
              <button type="button" className="icon-btn" title="Overwrite with current layout" onClick={() => run(() => backend.saveLayout(name, currentZones()), `Updated "${name}"`)}><Save size={13} /></button>
              <button type="button" className="icon-btn icon-btn--danger" title="Delete profile" onClick={() => setDeleting(name)}><Trash2 size={13} /></button>
            </>
          )}
        </div>
      ))}
    </div>
  );
};

export default LayoutMenu;
