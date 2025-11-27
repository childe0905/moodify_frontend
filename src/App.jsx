import React, { useState, useRef, useMemo, useEffect } from "react";
import axios from 'axios';
import { 
  Play, ExternalLink, Loader2, Search, BookOpen, Moon, 
  PartyPopper, Dumbbell, Coffee, HeartCrack, 
  LogOut, Activity, Music, User, BarChart2, AlertCircle
} from "lucide-react";
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';

import "./App.css"; 
// Visualizer is removed for now

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5050";
const GENRES = ["All", "Mandopop", "K-Pop", "J-Pop", "Jazz", "Lofi", "R&B", "Classical", "Electronic"];

// 1. 定義情境快選
const PRESETS = [
  { id: 'study', label: 'Focus', icon: <BookOpen size={16}/>, valence: 50, energy: 20, genre: 'Lofi', text: 'study focus' },
  { id: 'sad', label: 'Emo', icon: <HeartCrack size={16}/>, valence: 10, energy: 30, genre: 'All', text: 'sad lonely' },
  { id: 'party', label: 'Party', icon: <PartyPopper size={16}/>, valence: 90, energy: 90, genre: 'Electronic', text: 'party dance' },
  { id: 'gym', label: 'Workout', icon: <Dumbbell size={16}/>, valence: 70, energy: 95, genre: 'K-Pop', text: 'gym motivation' },
  { id: 'chill', label: 'Chill', icon: <Coffee size={16}/>, valence: 65, energy: 40, genre: 'R&B', text: 'relaxing afternoon' },
  { id: 'sleep', label: 'Sleep', icon: <Moon size={16}/>, valence: 50, energy: 5, genre: 'Classical', text: 'deep sleep' },
];

// 2. 氛圍微光色調設定
const COLOR_ANCHORS = [
  { v: 0, e: 100, start: [255, 107, 107], end: [255, 159, 67] }, 
  { v: 0, e: 0, start: [84, 160, 255], end: [95, 39, 205] },     
  { v: 100, e: 100, start: [254, 202, 87], end: [255, 159, 243] }, 
  { v: 100, e: 0, start: [29, 209, 161], end: [72, 219, 251] },   
  { v: 50, e: 50, start: [200, 214, 229], end: [223, 230, 233] }    
];

function interpolateShadow(valence, energy) {
  let r = 0, g = 0, b = 0;
  let totalWeight = 0;

  COLOR_ANCHORS.forEach(anchor => {
    const dist = Math.sqrt(Math.pow(valence - anchor.v, 2) + Math.pow(energy - anchor.e, 2));
    const weight = 1 / (Math.pow(dist, 2) + 0.1);
    
    r += ((anchor.start[0] + anchor.end[0]) / 2) * weight; 
    g += ((anchor.start[1] + anchor.end[1]) / 2) * weight; 
    b += ((anchor.start[2] + anchor.end[2]) / 2) * weight;
    
    totalWeight += weight;
  });

  const finalR = Math.round(r / totalWeight);
  const finalG = Math.round(g / totalWeight);
  const finalB = Math.round(b / totalWeight);

  return `
    0 0 120px rgba(${finalR}, ${finalG}, ${finalB}, 0.3), 
    0 0 50px rgba(${finalR}, ${finalG}, ${finalB}, 0.15)
  `;
}

// Tooltip
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="custom-tooltip">
        <p className="tooltip-date">{label}</p>
        <div className="tooltip-row" style={{ color: '#ffaf40' }}>
          <span className="dot" style={{ background: '#ffaf40' }}></span>
          Mood: <span className="val">{payload[0].value}</span>
        </div>
        <div className="tooltip-row" style={{ color: '#00d2d3' }}>
          <span className="dot" style={{ background: '#00d2d3' }}></span>
          Energy: <span className="val">{payload[1].value}</span>
        </div>
      </div>
    );
  }
  return null;
};

export default function App() {
  const [user, setUser] = useState(null); 
  const [view, setView] = useState('home'); 
  const [loginInput, setLoginInput] = useState("");

  const [userValence, setUserValence] = useState(50);
  const [userEnergy, setUserEnergy] = useState(50);
  const [inputText, setInputText] = useState("");
  const [genre, setGenre] = useState("All");

  const [song, setSong] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [historyData, setHistoryData] = useState([]);
  
  const [currentTrackId, setCurrentTrackId] = useState(null);

  const dynamicShadow = useMemo(() => {
    return interpolateShadow(userValence, userEnergy);
  }, [userValence, userEnergy]);

  const getValenceFloat = () => userValence / 100;
  const getEnergyFloat = () => userEnergy / 100;

  // 計算圖表的動態寬度：最少 60%，隨資料增加到 100%
  const chartWidth = useMemo(() => {
    if (historyData.length === 0) return '100%';
    const baseWidth = 60; 
    const variablePart = Math.min(40, (historyData.length / 40) * 40); 
    return `${baseWidth + variablePart}%`;
  }, [historyData.length]);

  // 計算節點大小：資料越多，點越小
  const dotRadius = useMemo(() => {
    if (historyData.length > 30) return 2;
    if (historyData.length > 15) return 3;
    return 4;
  }, [historyData.length]);

  const getTrackIdFromUrl = (url) => {
    if (!url) return null;
    try {
        const parts = url.split('/');
        const trackIndex = parts.indexOf('track');
        if (trackIndex !== -1 && trackIndex + 1 < parts.length) {
            return parts[trackIndex + 1].split('?')[0];
        }
    } catch (e) {
        return null;
    }
    return null;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!loginInput.trim()) return;
    try {
      const res = await axios.post(`${API_BASE}/login`, { username: loginInput });
      setUser(res.data);
      setLoginInput("");
    } catch (err) {
      alert("無法登入，請檢查後端連線");
    }
  };

  const fetchHistory = async () => {
    if (!user) return;
    try {
      const res = await axios.get(`${API_BASE}/history/${user.user_id}`);
      setHistoryData(res.data);
      setView('history');
    } catch (err) {
      console.error(err);
    }
  };

  const applyPreset = (preset) => {
    setUserValence(preset.valence);
    setUserEnergy(preset.energy);
    setGenre(preset.genre);
    setInputText(preset.text);
  };

  async function handleFindMusic() {
    setLoading(true);
    setSong(null);
    setCurrentTrackId(null); 

    try {
      const recResp = await axios.post(`${API_BASE}/spotify/recommend`, {
        text: inputText,
        valence: getValenceFloat(),
        arousal: getEnergyFloat(),
        genre: genre,
        user_id: user ? user.user_id : null 
      });

      const songJson = recResp.data;
      setSong(songJson);
      
      const tid = getTrackIdFromUrl(songJson.spotify_url);
      setCurrentTrackId(tid);

    } catch (e) {
      console.error(e);
      alert("連線錯誤，請確認後端 Server 是否已啟動");
    } finally {
      setLoading(false);
    }
  }

  const handleHistoryClick = (item) => {
      if (!item.spotify_url) {
          alert("此為舊紀錄，系統未儲存連結，無法播放 😢\n請嘗試搜尋並建立新紀錄！");
          return;
      }

      const tid = getTrackIdFromUrl(item.spotify_url);
      
      if (tid) {
          setView('home');
          setSong({
              name: item.song,
              artists: item.artist,
              album_image: item.image,
              spotify_url: item.spotify_url
          });
          setCurrentTrackId(tid);
      } else {
          window.open(item.spotify_url, "_blank");
      }
  };

  const getMoodLabel = () => userValence < 30 ? "Sad 😔" : userValence > 70 ? "Happy 😃" : "Neutral 😐";
  const getEnergyLabel = () => userEnergy < 30 ? "Chill 🌙" : userEnergy > 70 ? "Hype 🔥" : "Moderate ⚡";

  if (!user) {
    return (
      <div className="app-root" style={{ background: '#121212' }}>
        <div 
          className="app-container login-layout" 
          style={{ 
            boxShadow: dynamicShadow, 
            transition: 'box-shadow 0.6s ease-in-out',
            padding: 0, 
            overflow: 'hidden'
          }}
        >
          <div className="login-form-section">
            <div className="login-brand">
              <Music size={42} className="brand-icon" />
              <h1>Moodify</h1>
            </div>
            <div className="login-welcome">
              <h2>Welcome Back</h2>
              <p>Enter your nickname to synchronize your mood journey.</p>
            </div>
            
            <form onSubmit={handleLogin} className="login-form">
              <div className="input-group">
                <User size={20} className="input-icon" />
                <input 
                  type="text" 
                  className="login-input"
                  placeholder="Your Nickname"
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                />
              </div>
              <button className="primary-button login-btn" type="submit">
                Start Experience <ExternalLink size={18} />
              </button>
            </form>
          </div>

          <div className="login-visual-section">
            <div className="mood-orb"></div>
            <div className="visual-text">
              <h3>Discover Your Sound</h3>
              <p>Let emotions guide your playlist.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-root" style={{ background: '#121212' }}>
      <div 
        className="app-container"
        style={{ 
          boxShadow: dynamicShadow,
          transition: 'box-shadow 0.6s ease-in-out'
        }}
      >
        
        <header className="app-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <div>
              <span className="app-badge">Moodify</span>
              <h1 className="app-title">Hi, {user.username} 👋</h1>
            </div>
            <button className="icon-btn" onClick={() => setUser(null)} title="Logout">
              <LogOut size={20} />
            </button>
          </div>

          <div className="nav-tabs" style={{ display: 'flex', gap: '15px', marginTop: '20px' }}>
            <button 
              className={`nav-btn ${view === 'home' ? 'active' : ''}`} 
              onClick={() => setView('home')}
            >
              <Search size={16}/> Find Music
            </button>
            <button 
              className={`nav-btn ${view === 'history' ? 'active' : ''}`} 
              onClick={fetchHistory}
            >
              <Activity size={16}/> Mood History
            </button>
          </div>
        </header>

        <main 
          className="app-main"
          style={view === 'history' ? { display: 'block', maxWidth: '100%', margin: '0 auto' } : {}}
        >
          
          {view === 'home' && (
            <>
              <section className="card input-card">
                <h2 className="card-title">Customize Your Vibe</h2>
                
                <div className="presets-container">
                  {PRESETS.map(p => (
                    <button key={p.id} className="preset-btn" onClick={() => applyPreset(p)}>
                      <div className="preset-icon">{p.icon}</div>
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>

                <div className="search-box">
                  <Search size={18} className="search-icon"/>
                  <input 
                    type="text" 
                    className="custom-input"
                    placeholder="Or type anything (e.g., 'Jay Chou')"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleFindMusic()}
                  />
                </div>

                <div className="slider-container">
                  <div className="slider-group">
                    <div className="slider-header">
                      <span className="slider-label">MOOD</span>
                      <span className="slider-value">{getMoodLabel()}</span>
                    </div>
                    <input 
                      type="range" min="0" max="100" 
                      value={userValence} 
                      onChange={(e) => setUserValence(Number(e.target.value))}
                      className="range-input mood-range"
                    />
                  </div>

                  <div className="slider-group">
                    <div className="slider-header">
                      <span className="slider-label">ENERGY</span>
                      <span className="slider-value">{getEnergyLabel()}</span>
                    </div>
                    <input 
                      type="range" min="0" max="100" 
                      value={userEnergy} 
                      onChange={(e) => setUserEnergy(Number(e.target.value))}
                      className="range-input energy-range"
                    />
                  </div>
                </div>

                <div className="genre-section">
                  <p className="section-label">PREFERRED STYLE</p>
                  <div className="genre-grid">
                    {GENRES.map((g) => (
                      <button 
                        key={g} 
                        className={`genre-btn ${genre === g ? "active" : ""}`}
                        onClick={() => setGenre(g)}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <button className="primary-button" onClick={handleFindMusic} disabled={loading}>
                  {loading ? <><Loader2 className="animate-spin" size={20}/> Finding...</> : "Find Music"}
                </button>
              </section>

              <section className="card result-card">
                <h2 className="card-title">Your Music</h2>
                {!song ? (
                  <div className="empty-state"><p>Ready to vibe? 🎵</p></div>
                ) : (
                  <div className="fade-in">
                    <div className="song-box">
                      {currentTrackId ? (
                        <>
                            <div style={{ marginBottom: '20px' }}>
                                <iframe 
                                    style={{ borderRadius: "12px" }} 
                                    src={`https://open.spotify.com/embed/track/${currentTrackId}?utm_source=generator&theme=0`}
                                    width="100%" 
                                    height="352" 
                                    frameBorder="0" 
                                    allowFullScreen="" 
                                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" 
                                    loading="lazy"
                                ></iframe>
                            </div>
                            <p className="song-artist" style={{fontSize: '0.8rem', opacity: 0.5}}>
                                {song.name} - {song.artists}
                            </p>
                        </>
                      ) : (
                        <>
                            <img src={song.album_image} className="album-cover" alt="Album Art" />
                            <p className="song-name">{song.name}</p>
                            <p className="song-artist">{song.artists}</p>
                            <div className="song-buttons">
                                <a className="spotify-link" href={song.spotify_url} target="_blank" rel="noreferrer">
                                <ExternalLink size={16} /> Open in Spotify
                                </a>
                            </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </section>
            </>
          )}

          {view === 'history' && (
            <section className="card" style={{ width: '100%', minHeight: '600px', minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '25px' }}>
                 <div>
                   <h2 className="card-title" style={{marginBottom: '5px'}}>Mood Trend</h2>
                   <span style={{ fontSize: '0.85rem', opacity: 0.6, display: 'flex', alignItems: 'center', gap: '5px' }}>
                     <BarChart2 size={14}/> Analysis based on your recent activity
                   </span>
                 </div>
                 <div className="stat-box">
                    <span className="stat-label">TOTAL RECORDS</span>
                    <span className="stat-value">{historyData.length}</span>
                 </div>
              </div>

              {historyData.length > 0 ? (
                // 關鍵修改：應用動態寬度與 margin: auto 居中
                <div 
                  style={{ 
                    width: chartWidth, 
                    margin: '0 auto 30px auto', 
                    height: '320px', 
                    background: 'rgba(0,0,0,0.2)', 
                    borderRadius: '16px', 
                    position: 'relative', 
                    overflow: 'hidden',
                    transition: 'width 0.5s ease'
                  }}
                >
                  <div style={{ position: 'absolute', inset: '20px 20px 10px 10px' }}>
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0} debounce={1}>
                      <LineChart data={[...historyData].reverse()} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorMood" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ffaf40" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="#ffaf40" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis 
                          dataKey="date" 
                          stroke="#666" 
                          tick={{fontSize: 11, fill: '#aaa'}} 
                          tickLine={false}
                          axisLine={false}
                          minTickGap={30}
                        />
                        <YAxis 
                          domain={[0, 1]} 
                          stroke="#666" 
                          tick={{fontSize: 11, fill: '#aaa'}} 
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 2 }} />
                        <Legend iconType="circle" wrapperStyle={{ paddingTop: '10px' }}/>
                        
                        <Line 
                          type="monotone" 
                          dataKey="valence" 
                          name="Mood (Happy)" 
                          stroke="#ffaf40" 
                          strokeWidth={3} 
                          dot={{ r: dotRadius, strokeWidth: 2, stroke: '#ffaf40', fill: '#1e272e' }} 
                          activeDot={{ r: 6, stroke: '#ffaf40', strokeWidth: 0, fill: '#ffaf40' }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="energy" 
                          name="Energy" 
                          stroke="#00d2d3" 
                          strokeWidth={3} 
                          dot={{ r: dotRadius, strokeWidth: 2, stroke: '#00d2d3', fill: '#1e272e' }} 
                          activeDot={{ r: 6, stroke: '#00d2d3', strokeWidth: 0, fill: '#00d2d3' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : (
                <div className="empty-state">No history yet. Go find some music!</div>
              )}

              <h3 style={{ marginBottom: '15px', paddingLeft: '5px', opacity: 0.9, fontSize: '1rem' }}>Recent Tracks (Click to Play)</h3>
              <div className="history-list" style={{ overflowY: 'auto', maxHeight: '400px', paddingRight: '5px' }}>
                 {historyData.map((item, idx) => (
                    <div 
                      key={idx} 
                      className="history-item"
                      onClick={() => handleHistoryClick(item)}
                      style={{ cursor: item.spotify_url ? 'pointer' : 'not-allowed', opacity: item.spotify_url ? 1 : 0.6 }}
                      title={item.spotify_url ? "Play this track" : "No link available"}
                    >
                      <div className="history-img-box">
                        <img src={item.image} alt="cover" />
                        {item.spotify_url ? (
                            <div className="history-play-icon"><Play size={12} fill="white"/></div>
                        ) : (
                            <div className="history-play-icon"><AlertCircle size={12} color="red"/></div>
                        )}
                      </div>
                      <div className="history-info">
                        <div className="history-song">{item.song}</div>
                        <div className="history-artist">{item.artist}</div>
                      </div>
                      <div className="history-meta">
                        <div className="meta-tag">{item.mood}</div>
                        <div className="meta-date">{item.date}</div>
                      </div>
                    </div>
                 ))}
              </div>
            </section>
          )}

        </main>
      </div>
    </div>
  );
}