import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import {
  PlusCircle,
  LogIn,
  AlertCircle,
  Radio,
  History,
  Users,
  Crown,
  ArrowRight,
  MapPin,
} from 'lucide-react';

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [createName, setCreateName] = useState('');
  const [createDestination, setCreateDestination] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [activeRides, setActiveRides] = useState([]);
  const [historyRides, setHistoryRides] = useState([]);
  const [ridesLoading, setRidesLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const fetchUserRides = async () => {
      try {
        const res = await api.get('/rides');
        if (!isMounted) return;
        setActiveRides(res.data.activeRides || []);
        setHistoryRides(res.data.historyRides || []);
      } catch (err) {
        console.error('Failed to fetch rides:', err);
      } finally {
        if (isMounted) setRidesLoading(false);
      }
    };

    fetchUserRides();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleCreateRide = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/rides', {
        name: createName,
        destination: createDestination,
      });
      navigate(`/ride/${res.data.ride.id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not initialize ride session.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRide = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/rides/join', {
        rideCode: joinCode.trim().toUpperCase(),
      });
      navigate(`/ride/${res.data.ride.id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or non-existent ride code.');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div>
      <Navbar />
      <main style={{ maxWidth: '1040px', margin: '2.5rem auto', padding: '0 1.25rem 4rem' }}>
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.65rem', fontWeight: 600 }}>Ride Management</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem', fontSize: '0.92rem' }}>
            Initialize a new broadcast group, join via access code, or resume an active session.
          </p>
        </div>

        {error && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.85rem',
            backgroundColor: 'rgba(220, 38, 38, 0.1)',
            border: '1px solid var(--danger)',
            color: '#fca5a5',
            borderRadius: '6px',
            marginBottom: '1.5rem',
            fontSize: '0.9rem',
          }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* Create & Join Forms */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginBottom: '3rem' }}>
          <div style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            padding: '1.5rem',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.15rem' }}>
              <PlusCircle size={19} color="#3b82f6" />
              <h2 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Create New Ride</h2>
            </div>
            <form onSubmit={handleCreateRide} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                  Ride Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bhubaneswar to Puri"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.6rem',
                    backgroundColor: 'var(--bg-subtle)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '4px',
                    color: 'var(--text-main)',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                  Destination (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Puri Beach"
                  value={createDestination}
                  onChange={(e) => setCreateDestination(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.6rem',
                    backgroundColor: 'var(--bg-subtle)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '4px',
                    color: 'var(--text-main)',
                    outline: 'none',
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: '0.7rem',
                  backgroundColor: 'var(--primary)',
                  border: 'none',
                  borderRadius: '4px',
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                  marginTop: '0.35rem',
                }}
              >
                Initialize Ride
              </button>
            </form>
          </div>

          <div style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            padding: '1.5rem',
            display: 'flex',
            flexDirection: 'column',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.15rem' }}>
              <LogIn size={19} color="#16a34a" />
              <h2 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Join With Code</h2>
            </div>
            <form onSubmit={handleJoinRide} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', flex: 1 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                  Ride Access Code
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. RS7K29"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.6rem',
                    backgroundColor: 'var(--bg-subtle)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '4px',
                    color: 'var(--text-main)',
                    letterSpacing: '1.5px',
                    textTransform: 'uppercase',
                    outline: 'none',
                  }}
                />
              </div>

              <div style={{ flex: 1 }} />

              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: '0.7rem',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '4px',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Join Session
              </button>
            </form>
          </div>
        </div>

        {/* Active Rides Section */}
        <section style={{ marginBottom: '3rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <Radio size={18} color="#16a34a" />
            <h2 style={{ fontSize: '1.15rem', fontWeight: 600 }}>
              Active Rides ({activeRides.length})
            </h2>
          </div>

          {ridesLoading ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Loading active sessions...</p>
          ) : activeRides.length === 0 ? (
            <div style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '1.5rem',
              color: 'var(--text-muted)',
              fontSize: '0.9rem',
            }}>
              No active rides right now. Create a new ride or join one using a ride code.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
              {activeRides.map((ride) => {
                const isLeader = user && ride.creator_id === user.id;
                const isPaused = ride.status === 'paused';

                return (
                  <div
                    key={ride.id}
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '1.25rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.75rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <div>
                        <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>{ride.name}</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '0.2rem' }}>
                          <MapPin size={13} />
                          <span>{ride.destination || 'Destination not set'}</span>
                        </div>
                      </div>
                      <span style={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        padding: '0.2rem 0.5rem',
                        borderRadius: '4px',
                        backgroundColor: isPaused ? 'rgba(234, 179, 8, 0.15)' : 'rgba(22, 163, 74, 0.15)',
                        color: isPaused ? '#facc15' : '#4ade80',
                        border: `1px solid ${isPaused ? 'rgba(234, 179, 8, 0.4)' : 'rgba(22, 163, 74, 0.4)'}`,
                      }}>
                        {ride.status}
                      </span>
                    </div>

                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.8rem',
                      color: 'var(--text-muted)',
                      paddingTop: '0.5rem',
                      borderTop: '1px solid var(--border-color)',
                    }}>
                      <span style={{ fontFamily: 'monospace', color: 'var(--text-main)', fontWeight: 600 }}>
                        {ride.ride_code}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        {isLeader && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#eab308' }}>
                            <Crown size={13} /> Leader
                          </span>
                        )}
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Users size={13} /> {ride.member_count}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => navigate(`/ride/${ride.id}`)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                        width: '100%',
                        padding: '0.55rem',
                        backgroundColor: 'var(--primary)',
                        border: 'none',
                        borderRadius: '4px',
                        color: '#fff',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <span>Open Live Map</span>
                      <ArrowRight size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Ride History Section */}
        <section>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <History size={18} color="var(--text-muted)" />
            <h2 style={{ fontSize: '1.15rem', fontWeight: 600 }}>
              Ride History ({historyRides.length})
            </h2>
          </div>

          {ridesLoading ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Loading history...</p>
          ) : historyRides.length === 0 ? (
            <div style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '1.5rem',
              color: 'var(--text-muted)',
              fontSize: '0.9rem',
            }}>
              No completed rides yet. Ended trips will appear here.
            </div>
          ) : (
            <div style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              overflowX: 'auto',
            }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 500 }}>Ride Name</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 500 }}>Destination</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 500 }}>Code</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 500 }}>Role</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 500 }}>Date</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 500 }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {historyRides.map((ride) => {
                    const isLeader = user && ride.creator_id === user.id;
                    return (
                      <tr key={ride.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 500 }}>{ride.name}</td>
                        <td style={{ padding: '0.85rem 1rem', color: 'var(--text-muted)' }}>
                          {ride.destination || '—'}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontFamily: 'monospace' }}>{ride.ride_code}</td>
                        <td style={{ padding: '0.85rem 1rem', color: isLeader ? '#eab308' : 'var(--text-muted)' }}>
                          {isLeader ? 'Leader' : 'Member'}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: 'var(--text-muted)' }}>
                          {formatDate(ride.created_at)}
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span style={{
                            fontSize: '0.72rem',
                            textTransform: 'uppercase',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--text-muted)',
                            border: '1px solid var(--border-color)',
                          }}>
                            {ride.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}