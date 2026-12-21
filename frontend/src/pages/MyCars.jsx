import React, { useState, useEffect } from 'react';
import Dialog from '../components/Dialog';
import api from '../api';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';

import { useLocation } from 'react-router-dom';

const empty = { brand: '', model: '', year: '', registrationNumber: '' };

const MyCars = () => {
  const { state } = useLocation();
  const [editing, setEditing] = useState(null);
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showForm, setShowForm] = useState(Boolean(state?.add));
  const [formData, setFormData] = useState(empty);
  const [vehicleToDelete, setVehicleToDelete] = useState(null);

  useEffect(() => {
    fetchCars();
  }, []);

  const fetchCars = async () => {
    try {
      const res = await api.get('/cars');
      setCars(res.data.data);
      setFailed(false);
    } catch (err) {
      setFailed(true);
      toast.error(err.response?.data?.message || 'Could not load cars.');
    } finally {
      setLoading(false);
    }
  };

  function editCar(car) {
    const { brand, model, year, registrationNumber } = car;
    setFormData({ brand, model, year, registrationNumber });
    setEditing(car._id);
    setShowForm(true);
    window.scrollTo(0, 0);
  }

  const handleSave = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (editing) await api.put('/cars/' + editing, formData);
      else await api.post('/cars', formData);
      setEditing(null);
      setShowForm(false);
      setFormData(empty);
      await fetchCars();
      toast.success(editing ? 'Vehicle updated.' : 'Vehicle added.');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Could not save this vehicle.");
    } finally { setBusy(false); }
  };

  const confirmDelete = async () => {
    if (!vehicleToDelete || busy) return;
    setBusy(true);
    try {
      await api.delete(`/cars/${vehicleToDelete._id}`);
      setVehicleToDelete(null);
      await fetchCars();
      toast.success('Vehicle removed.');
    } catch {
      toast.error("Failed to delete car");
    } finally { setBusy(false); }
  };

  if (failed) return <div className="p-10 text-center"><button className="btn-primary" onClick={fetchCars}>Retry loading cars</button></div>;
  if (loading) return <div className="p-8 mt-20 text-center animate-pulse flex items-center justify-center gap-2"><Loader2 className="animate-spin" /> Accessing Garage...</div>;

  return (
    <div className="p-6 md:p-12 max-w-7xl mx-auto">
      <div className="flex flex-wrap gap-4 justify-between items-center mb-8 border-b border-surface-container-high pb-4">
        <h1 className="text-3xl font-heading font-bold text-white">My cars</h1>
        <button disabled={busy} onClick={() => { setShowForm(!showForm); setFormData(empty); setEditing(null); }} className="btn-primary flex items-center gap-2">
          {showForm ? 'Cancel' : <><Plus size={16} /> Register Vehicle</>}
        </button>
      </div>

      {showForm && (
        <div className="glass-card p-6 mb-8 max-w-2xl">
          <h2 className="text-xl font-heading mb-4">{editing ? 'Edit vehicle' : 'Register vehicle'}</h2>
          <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input className="input-glow" aria-label="Brand" maxLength={60} placeholder="Brand (e.g. Maruti)" required value={formData.brand} onChange={e => setFormData({ ...formData, brand: e.target.value })} />
            <input className="input-glow" aria-label="Model" maxLength={80} placeholder="Model (e.g. Swift)" required value={formData.model} onChange={e => setFormData({ ...formData, model: e.target.value })} />
            <input className="input-glow" type="number" aria-label="Year" min={1886} max={new Date().getFullYear()+1} placeholder="Year" required value={formData.year} onChange={e => setFormData({ ...formData, year: e.target.value })} />
            <input className="input-glow" aria-label="Registration number" pattern="[A-Za-z0-9 \-]{2,30}" maxLength={30} placeholder="Reg. Number (e.g. MH01AB1234)" required value={formData.registrationNumber} onChange={e => setFormData({ ...formData, registrationNumber: e.target.value.toUpperCase() })} />
            <button type="submit" disabled={busy} className="btn-primary sm:col-span-2 mt-4">Save vehicle</button>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {cars.length === 0 ? (
          <p className="text-secondary">No vehicles detected in your garage.</p>
        ) : (
          cars.map(car => (
            <div key={car._id} className="glass-card p-6 border-l-4 border-primary hover:border-l-8 transition-all relative overflow-hidden group">
              <div className="absolute right-0 top-0 h-32 w-32 bg-primary/5 rounded-bl-[100px] -z-10 group-hover:bg-primary/10 transition-colors"></div>
              <div className="flex flex-wrap justify-between items-start gap-4 break-all">
                <div>
                  <h3 className="text-2xl font-heading font-bold text-white">{car.brand} {car.model}</h3>
                  <p className="text-sm text-secondary">{car.year}</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="bg-surface-lowest px-3 py-1 rounded-md border border-outline-variant/20 font-mono text-sm tracking-widest text-primary break-all">
                    {car.registrationNumber}
                  </div>
                  <button className="p-2 text-secondary hover:text-white" onClick={() => editCar(car)}
                    aria-label={'Edit ' + car.registrationNumber} disabled={busy}>
                    <Pencil size={17} />
                  </button>
                  <button disabled={busy || editing === car._id}
                    onClick={() => setVehicleToDelete(car)}
                    className="p-2 text-red-400 hover:bg-red-500/10 rounded-md" aria-label={"Remove " + car.registrationNumber}
                    title="Remove Vehicle"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {vehicleToDelete && (
        <Dialog title="Delete vehicle" onClose={() => { if (!busy) setVehicleToDelete(null); }}>
            <h2 className="text-2xl font-heading font-bold text-white mb-2">Delete Vehicle?</h2>
            <p className="text-secondary mb-6 leading-relaxed">
              Are you sure you want to delete <strong className="text-white">{vehicleToDelete.brand} {vehicleToDelete.model}</strong> ({vehicleToDelete.registrationNumber})? This will permanently erase the vehicle and all its documents.
            </p>
            <div className="flex gap-4 justify-end">
              <button onClick={() => setVehicleToDelete(null)} className="px-5 py-2 rounded-lg text-secondary hover:text-white hover:bg-surface-container-highest transition-colors font-bold cursor-pointer">Cancel</button>
              <button disabled={busy} onClick={confirmDelete} className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold transition-colors cursor-pointer">Delete Permanently</button>
            </div>
        </Dialog>
      )}
    </div>
  );
};

export default MyCars;
