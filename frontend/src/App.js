import { useState, useEffect, createContext, useContext } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { Toaster, toast } from "sonner";
import { Sword, Shield, Zap, Heart, Trophy, Users, ShoppingBag, ScrollText, Crown, LogOut, Menu, X, ChevronUp, Target, Clock, Skull, Star, Lock, Unlock, Dumbbell } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Auth Context
const AuthContext = createContext(null);

const useAuth = () => useContext(AuthContext);

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (authToken) => {
    try {
      const res = await axios.get(`${API}/user/profile`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      setUser(res.data);
    } catch (e) {
      localStorage.removeItem("token");
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchProfile(token);
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = async (email, password) => {
    const res = await axios.post(`${API}/auth/login`, { email, password });
    localStorage.setItem("token", res.data.token);
    setToken(res.data.token);
    await fetchProfile(res.data.token);
    return res.data;
  };

  const register = async (email, password, hunterName) => {
    const res = await axios.post(`${API}/auth/register`, { email, password, hunter_name: hunterName });
    localStorage.setItem("token", res.data.token);
    setToken(res.data.token);
    await fetchProfile(res.data.token);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  };

  const refreshUser = async () => {
    if (token) await fetchProfile(token);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, loading, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

// Protected Route
const ProtectedRoute = ({ children }) => {
  const { token, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!token) return <Navigate to="/" replace />;
  return children;
};

// Loading Screen
const LoadingScreen = () => (
  <div className="min-h-screen bg-[#020617] flex items-center justify-center">
    <div className="text-center">
      <div className="text-4xl font-bold text-blue-500 text-glow animate-pulse">SISTEMA</div>
      <div className="mt-4 text-slate-400">Conectando...</div>
    </div>
  </div>
);

// Landing / Auth Page
const LandingPage = () => {
  const { token, login, register } = useAuth();
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [hunterName, setHunterName] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (token) navigate("/dashboard");
  }, [token, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isLogin) {
        await login(email, password);
        toast.success("[SISTEMA] Conexión establecida");
      } else {
        await register(email, password, hunterName);
        toast.success("[SISTEMA] Nuevo cazador registrado");
      }
      navigate("/dashboard");
    } catch (e) {
      toast.error(e.response?.data?.detail || "Error de conexión");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] bg-pattern relative overflow-hidden">
      {/* Background image with overlay */}
      <div 
        className="absolute inset-0 bg-cover bg-center opacity-30"
        style={{ backgroundImage: "url('https://images.unsplash.com/photo-1663511172522-17006d0e9eb7')" }}
      />
      <div className="absolute inset-0 hero-overlay" />
      
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4">
        {/* Logo */}
        <div className="mb-12 text-center">
          <h1 className="text-5xl md:text-7xl font-black text-white tracking-tighter uppercase">
            <span className="text-blue-500 text-glow">SOLO</span> LEVELING
          </h1>
          <p className="mt-4 text-slate-400 text-lg tracking-widest uppercase">Sistema de Entrenamiento Real</p>
        </div>

        {/* Auth Form */}
        <div className="system-window w-full max-w-md">
          <div className="system-window-header flex items-center gap-2">
            <div className="w-3 h-3 bg-blue-500" />
            <span className="text-blue-400 font-semibold uppercase tracking-wider text-sm">
              {isLogin ? "Acceso al Sistema" : "Registro de Cazador"}
            </span>
          </div>
          
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-slate-400 text-sm mb-2 uppercase tracking-wider">Nombre de Cazador</label>
                <Input
                  data-testid="hunter-name-input"
                  type="text"
                  value={hunterName}
                  onChange={(e) => setHunterName(e.target.value)}
                  className="input-system w-full"
                  placeholder="Sung Jin-Woo"
                  required={!isLogin}
                />
              </div>
            )}
            
            <div>
              <label className="block text-slate-400 text-sm mb-2 uppercase tracking-wider">Email</label>
              <Input
                data-testid="email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-system w-full"
                placeholder="hunter@system.com"
                required
              />
            </div>
            
            <div>
              <label className="block text-slate-400 text-sm mb-2 uppercase tracking-wider">Contraseña</label>
              <Input
                data-testid="password-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-system w-full"
                placeholder="••••••••"
                required
              />
            </div>
            
            <Button
              data-testid="submit-btn"
              type="submit"
              disabled={loading}
              className="btn-system-solid w-full mt-6"
            >
              {loading ? "Conectando..." : isLogin ? "Acceder" : "Registrarse"}
            </Button>
            
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="w-full text-center text-slate-500 hover:text-blue-400 text-sm mt-4 transition-colors"
            >
              {isLogin ? "¿Nuevo cazador? Regístrate" : "¿Ya tienes cuenta? Accede"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

// Navigation
const Navigation = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { path: "/dashboard", label: "Panel", icon: Target },
    { path: "/quests", label: "Misiones", icon: ScrollText },
    { path: "/dungeons", label: "Mazmorras", icon: Skull },
    { path: "/profile", label: "Cazador", icon: Crown },
    { path: "/shop", label: "Tienda", icon: ShoppingBag },
    { path: "/guilds", label: "Gremios", icon: Users },
    { path: "/ranking", label: "Ranking", icon: Trophy },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass-dark border-b border-blue-500/20">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div 
            className="flex items-center gap-2 cursor-pointer" 
            onClick={() => navigate("/dashboard")}
          >
            <div className="w-8 h-8 bg-blue-500 flex items-center justify-center">
              <Sword className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-white text-lg hidden sm:block">SISTEMA</span>
          </div>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`nav-item flex items-center gap-2 py-4 text-sm uppercase tracking-wider font-medium ${location.pathname === item.path ? "active" : ""}`}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </button>
            ))}
          </div>

          {/* User Info & Logout */}
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-3">
              <div className={`rank-badge rank-badge-${user?.rank?.toLowerCase()}`}>
                {user?.rank}
              </div>
              <span className="text-slate-300 font-medium">Nv.{user?.level}</span>
            </div>
            <button
              data-testid="logout-btn"
              onClick={logout}
              className="text-slate-400 hover:text-red-400 transition-colors"
            >
              <LogOut className="w-5 h-5" />
            </button>
            <button
              className="md:hidden text-slate-400"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Nav */}
      {mobileOpen && (
        <div className="md:hidden glass-dark border-t border-blue-500/20">
          {navItems.map((item) => (
            <button
              key={item.path}
              onClick={() => { navigate(item.path); setMobileOpen(false); }}
              className={`flex items-center gap-3 w-full px-4 py-3 text-left ${location.pathname === item.path ? "text-blue-400 bg-blue-500/10" : "text-slate-400"}`}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </nav>
  );
};

// Layout
const Layout = ({ children }) => (
  <div className="min-h-screen bg-[#020617] bg-pattern">
    <Navigation />
    <main className="pt-20 pb-8 px-4">
      <div className="max-w-7xl mx-auto">
        {children}
      </div>
    </main>
  </div>
);

// Stat Bar Component
const StatBar = ({ label, value, maxValue = 100, icon: Icon, colorClass }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-sm">
      <div className="flex items-center gap-2 text-slate-400">
        <Icon className="w-4 h-4" />
        <span className="uppercase tracking-wider">{label}</span>
      </div>
      <span className="text-white font-bold">{value}</span>
    </div>
    <div className="stat-bar">
      <div 
        className={`stat-bar-fill ${colorClass}`} 
        style={{ width: `${Math.min((value / maxValue) * 100, 100)}%` }} 
      />
    </div>
  </div>
);

// Dashboard Page
const DashboardPage = () => {
  const { user, refreshUser, token } = useAuth();
  const [dailyQuest, setDailyQuest] = useState(null);
  const [punishments, setPunishments] = useState([]);
  const [showLevelUp, setShowLevelUp] = useState(false);
  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      const [questRes, punishRes] = await Promise.all([
        axios.get(`${API}/quests/daily`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/quests/punishment`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      setDailyQuest(questRes.data);
      setPunishments(punishRes.data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const completeQuest = async (questId) => {
    try {
      const res = await axios.post(
        `${API}/quests/complete`,
        { quest_id: questId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`[SISTEMA] +${res.data.exp_gained} EXP | +${res.data.gold_gained} Oro`);
      if (res.data.level_up) {
        setShowLevelUp(true);
        setTimeout(() => setShowLevelUp(false), 3000);
      }
      if (res.data.achievements_unlocked?.length > 0) {
        res.data.achievements_unlocked.forEach(ach => {
          toast.success(`[LOGRO] ${ach.name} desbloqueado!`);
        });
      }
      await refreshUser();
      await fetchData();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Error al completar misión");
    }
  };

  const failQuest = async (questId) => {
    try {
      const res = await axios.post(
        `${API}/quests/fail`,
        { quest_id: questId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.error(res.data.message);
      await refreshUser();
      await fetchData();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Error");
    }
  };

  if (!user) return <LoadingScreen />;

  const expProgress = (user.experience / user.exp_to_next) * 100;

  return (
    <Layout>
      {/* Level Up Modal */}
      <Dialog open={showLevelUp} onOpenChange={setShowLevelUp}>
        <DialogContent className="system-window border-yellow-500">
          <div className="text-center py-8">
            <ChevronUp className="w-16 h-16 text-yellow-500 mx-auto animate-bounce" />
            <h2 className="text-3xl font-black text-yellow-500 text-glow-purple mt-4">¡NIVEL ARRIBA!</h2>
            <p className="text-slate-400 mt-2">Has alcanzado el nivel {user.level}</p>
            <p className="text-blue-400 mt-4">+3 Puntos de Estadística</p>
          </div>
        </DialogContent>
      </Dialog>

      <div data-testid="dashboard" className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-slate-500 text-sm uppercase tracking-widest">Cazador</p>
            <h1 className="text-3xl md:text-4xl font-black text-white">{user.hunter_name}</h1>
            <p className="text-blue-400 mt-1">{user.title}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className={`rank-badge rank-badge-${user.rank.toLowerCase()} text-2xl px-6 py-2`}>
              RANGO {user.rank}
            </div>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Stats */}
          <div className="space-y-6">
            {/* Level & EXP */}
            <div className="quest-card p-6">
              <div className="flex items-center justify-between mb-4">
                <span className="text-slate-400 uppercase tracking-wider text-sm">Nivel</span>
                <span className="text-3xl font-black text-white">{user.level}</span>
              </div>
              <Progress value={expProgress} className="h-3 bg-slate-800" />
              <div className="flex justify-between mt-2 text-sm">
                <span className="text-slate-500">{user.experience} EXP</span>
                <span className="text-blue-400">{user.exp_to_next} EXP</span>
              </div>
            </div>

            {/* Stats */}
            <div className="quest-card p-6 space-y-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-bold text-white uppercase tracking-wider">Estadísticas</h3>
                {user.stat_points > 0 && (
                  <span className="text-blue-400 text-sm">+{user.stat_points} puntos</span>
                )}
              </div>
              <StatBar label="Fuerza" value={user.stats.strength} icon={Sword} colorClass="stat-strength" />
              <StatBar label="Resistencia" value={user.stats.endurance} icon={Shield} colorClass="stat-endurance" />
              <StatBar label="Agilidad" value={user.stats.agility} icon={Zap} colorClass="stat-agility" />
              <StatBar label="Vitalidad" value={user.stats.vitality} icon={Heart} colorClass="stat-vitality" />
              {user.stat_points > 0 && (
                <Button 
                  onClick={() => navigate("/profile")}
                  className="btn-system w-full mt-4"
                >
                  Asignar Puntos
                </Button>
              )}
            </div>

            {/* Resources */}
            <div className="quest-card p-6">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 uppercase tracking-wider text-sm">Oro</span>
                <span className="text-yellow-500 font-bold text-xl">{user.gold}</span>
              </div>
            </div>
          </div>

          {/* Center Column - Daily Quest */}
          <div className="lg:col-span-2 space-y-6">
            {/* Punishment Warning */}
            {punishments.length > 0 && (
              <div className="quest-card p-6 border-red-500/50 bg-red-950/20">
                <div className="flex items-center gap-3 mb-4">
                  <Skull className="w-6 h-6 text-red-500" />
                  <h3 className="text-lg font-bold text-red-400 uppercase">Castigos Pendientes</h3>
                </div>
                {punishments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-3 border-t border-red-500/20">
                    <div>
                      <p className="text-white font-medium">{p.name}</p>
                      <p className="text-slate-400 text-sm">
                        {p.exercises.map(ex => `${ex.reps} ${ex.unit} ${ex.name}`).join(", ")}
                      </p>
                    </div>
                    <Button
                      data-testid={`complete-punishment-${p.id}`}
                      onClick={() => completeQuest(p.id)}
                      className="btn-system text-sm"
                    >
                      Completar
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Daily Quest */}
            {dailyQuest && (
              <div className="quest-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <Target className="w-6 h-6 text-blue-500" />
                    <h3 className="text-lg font-bold text-white uppercase">Misión Diaria</h3>
                  </div>
                  <div className={`rank-badge rank-badge-${dailyQuest.difficulty.toLowerCase()}`}>
                    {dailyQuest.difficulty}
                  </div>
                </div>

                <p className="text-slate-400 mb-4">{dailyQuest.description}</p>

                <div className="space-y-3 mb-6">
                  {dailyQuest.exercises.map((ex, i) => (
                    <div key={i} className="flex items-center justify-between py-2 border-b border-slate-800">
                      <div className="flex items-center gap-3">
                        <Dumbbell className="w-4 h-4 text-slate-500" />
                        <span className="text-white">{ex.name}</span>
                      </div>
                      <span className="text-blue-400 font-mono">{ex.reps} {ex.unit}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-sm mb-6">
                  <div className="flex items-center gap-4">
                    <span className="text-green-400">+{dailyQuest.exp_reward} EXP</span>
                    <span className="text-yellow-400">+{dailyQuest.gold_reward} Oro</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500">
                    <Clock className="w-4 h-4" />
                    <span>{dailyQuest.time_limit_hours}h límite</span>
                  </div>
                </div>

                {dailyQuest.is_completed ? (
                  <div className="text-center py-4 text-green-400 font-bold uppercase tracking-wider">
                    ✓ Misión Completada
                  </div>
                ) : (
                  <div className="flex gap-4">
                    <Button
                      data-testid="complete-daily-quest"
                      onClick={() => completeQuest(dailyQuest.id)}
                      className="btn-system-solid flex-1"
                    >
                      Completar Misión
                    </Button>
                    <Button
                      data-testid="fail-daily-quest"
                      onClick={() => failQuest(dailyQuest.id)}
                      className="btn-system text-red-400 border-red-500/50 hover:bg-red-500/10"
                    >
                      Fallar
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Quick Actions */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Mazmorras", icon: Skull, path: "/dungeons", color: "text-purple-400" },
                { label: "Tienda", icon: ShoppingBag, path: "/shop", color: "text-yellow-400" },
                { label: "Gremios", icon: Users, path: "/guilds", color: "text-green-400" },
                { label: "Ranking", icon: Trophy, path: "/ranking", color: "text-blue-400" },
              ].map((item) => (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className="quest-card p-4 card-hover text-center"
                >
                  <item.icon className={`w-8 h-8 ${item.color} mx-auto mb-2`} />
                  <span className="text-slate-300 text-sm uppercase tracking-wider">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

// Quests Page
const QuestsPage = () => {
  const { token, refreshUser } = useAuth();
  const [dailyQuest, setDailyQuest] = useState(null);
  const [punishments, setPunishments] = useState([]);

  const fetchData = async () => {
    try {
      const [questRes, punishRes] = await Promise.all([
        axios.get(`${API}/quests/daily`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/quests/punishment`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      setDailyQuest(questRes.data);
      setPunishments(punishRes.data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const completeQuest = async (questId) => {
    try {
      const res = await axios.post(
        `${API}/quests/complete`,
        { quest_id: questId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`[SISTEMA] +${res.data.exp_gained} EXP | +${res.data.gold_gained} Oro`);
      await refreshUser();
      await fetchData();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Error");
    }
  };

  return (
    <Layout>
      <div data-testid="quests-page" className="space-y-6">
        <h1 className="text-3xl font-black text-white uppercase">Misiones</h1>

        <Tabs defaultValue="daily" className="space-y-6">
          <TabsList className="bg-slate-900 border border-blue-500/20">
            <TabsTrigger value="daily" className="data-[state=active]:bg-blue-500/20">Diarias</TabsTrigger>
            <TabsTrigger value="punishment" className="data-[state=active]:bg-red-500/20">Castigos ({punishments.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="daily">
            {dailyQuest && (
              <div className="quest-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-white">{dailyQuest.name}</h3>
                  <div className={`rank-badge rank-badge-${dailyQuest.difficulty.toLowerCase()}`}>
                    {dailyQuest.difficulty}
                  </div>
                </div>
                <p className="text-slate-400 mb-6">{dailyQuest.description}</p>
                
                <div className="space-y-3 mb-6">
                  {dailyQuest.exercises.map((ex, i) => (
                    <div key={i} className="flex items-center justify-between py-3 px-4 bg-slate-900/50 border border-slate-800">
                      <span className="text-white font-medium">{ex.name}</span>
                      <span className="text-blue-400 font-mono text-lg">{ex.reps} {ex.unit}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between mb-6">
                  <div className="space-x-4">
                    <span className="text-green-400">+{dailyQuest.exp_reward} EXP</span>
                    <span className="text-yellow-400">+{dailyQuest.gold_reward} Oro</span>
                  </div>
                </div>

                {dailyQuest.is_completed ? (
                  <div className="text-center py-4 text-green-400 font-bold">✓ COMPLETADA</div>
                ) : (
                  <Button
                    data-testid="complete-quest-btn"
                    onClick={() => completeQuest(dailyQuest.id)}
                    className="btn-system-solid w-full"
                  >
                    Completar Misión
                  </Button>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="punishment">
            {punishments.length === 0 ? (
              <div className="quest-card p-8 text-center">
                <p className="text-slate-400">No tienes castigos pendientes</p>
              </div>
            ) : (
              <div className="space-y-4">
                {punishments.map((p) => (
                  <div key={p.id} className="quest-card p-6 border-red-500/30">
                    <h3 className="text-lg font-bold text-red-400 mb-4">{p.name}</h3>
                    <div className="space-y-2 mb-4">
                      {p.exercises.map((ex, i) => (
                        <div key={i} className="flex justify-between text-slate-300">
                          <span>{ex.name}</span>
                          <span className="text-red-400">{ex.reps} {ex.unit}</span>
                        </div>
                      ))}
                    </div>
                    <Button
                      onClick={() => completeQuest(p.id)}
                      className="btn-system w-full"
                    >
                      Completar Castigo (+{p.exp_reward} EXP)
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
};

// Dungeons Page
const DungeonsPage = () => {
  const { token, refreshUser } = useAuth();
  const [dungeons, setDungeons] = useState([]);

  useEffect(() => {
    const fetchDungeons = async () => {
      try {
        const res = await axios.get(`${API}/quests/special`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setDungeons(res.data);
      } catch (e) {
        console.error(e);
      }
    };
    fetchDungeons();
  }, [token]);

  const completeDungeon = async (dungeonId) => {
    try {
      const res = await axios.post(
        `${API}/quests/complete`,
        { quest_id: dungeonId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`[SISTEMA] Mazmorra completada! +${res.data.exp_gained} EXP`);
      if (res.data.achievements_unlocked?.length > 0) {
        res.data.achievements_unlocked.forEach(ach => {
          toast.success(`[LOGRO] ${ach.name} desbloqueado!`);
        });
      }
      await refreshUser();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Error");
    }
  };

  return (
    <Layout>
      <div data-testid="dungeons-page" className="space-y-6">
        <div className="flex items-center gap-4">
          <Skull className="w-8 h-8 text-purple-500" />
          <h1 className="text-3xl font-black text-white uppercase">Mazmorras</h1>
        </div>

        <p className="text-slate-400">Desafíos especiales con mayores recompensas. El entrenamiento se multiplica según la dificultad.</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {dungeons.map((dungeon) => (
            <div 
              key={dungeon.id} 
              className={`quest-card p-6 difficulty-${dungeon.difficulty.toLowerCase()} border-2`}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-white">{dungeon.name}</h3>
                <div className={`rank-badge rank-badge-${dungeon.difficulty.toLowerCase()}`}>
                  {dungeon.difficulty}
                </div>
              </div>

              <div className="space-y-2 mb-4">
                {dungeon.exercises.map((ex, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-slate-400">{ex.name}</span>
                    <span className="text-white font-mono">{ex.reps} {ex.unit}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between text-sm mb-4">
                <span className="text-green-400">+{dungeon.exp_reward} EXP</span>
                <span className="text-yellow-400">+{dungeon.gold_reward} Oro</span>
              </div>

              <Button
                data-testid={`complete-dungeon-${dungeon.id}`}
                onClick={() => completeDungeon(dungeon.id)}
                className="btn-system w-full"
              >
                Entrar a la Mazmorra
              </Button>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
};

// Profile Page
const ProfilePage = () => {
  const { user, token, refreshUser } = useAuth();
  const [achievements, setAchievements] = useState([]);

  useEffect(() => {
    const fetchAchievements = async () => {
      try {
        const res = await axios.get(`${API}/achievements`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setAchievements(res.data);
      } catch (e) {
        console.error(e);
      }
    };
    fetchAchievements();
  }, [token]);

  const upgradeStat = async (statName) => {
    try {
      await axios.post(
        `${API}/user/upgrade-stat`,
        { stat_name: statName, points: 1 },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`[SISTEMA] ${statName} aumentada`);
      await refreshUser();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Error");
    }
  };

  if (!user) return <LoadingScreen />;

  const stats = [
    { key: "strength", label: "Fuerza", icon: Sword, color: "text-red-400" },
    { key: "endurance", label: "Resistencia", icon: Shield, color: "text-green-400" },
    { key: "agility", label: "Agilidad", icon: Zap, color: "text-blue-400" },
    { key: "vitality", label: "Vitalidad", icon: Heart, color: "text-yellow-400" },
  ];

  return (
    <Layout>
      <div data-testid="profile-page" className="space-y-6">
        {/* Header */}
        <div className="quest-card p-8">
          <div className="flex flex-col md:flex-row md:items-center gap-6">
            <div className={`w-24 h-24 bg-slate-800 flex items-center justify-center text-4xl font-black rank-${user.rank.toLowerCase()}`}>
              {user.rank}
            </div>
            <div className="flex-1">
              <h1 className="text-3xl font-black text-white">{user.hunter_name}</h1>
              <p className="text-blue-400 mt-1">{user.title}</p>
              <div className="flex items-center gap-6 mt-4 text-sm">
                <span className="text-slate-400">Nivel <span className="text-white font-bold">{user.level}</span></span>
                <span className="text-slate-400">Misiones <span className="text-white font-bold">{user.quests_completed}</span></span>
                <span className="text-slate-400">Oro <span className="text-yellow-400 font-bold">{user.gold}</span></span>
              </div>
            </div>
          </div>
        </div>

        {/* Stats with upgrade */}
        <div className="quest-card p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-white uppercase">Estadísticas</h2>
            {user.stat_points > 0 && (
              <span className="text-blue-400 font-bold">Puntos disponibles: {user.stat_points}</span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {stats.map((stat) => (
              <div key={stat.key} className="flex items-center gap-4 p-4 bg-slate-900/50 border border-slate-800">
                <stat.icon className={`w-8 h-8 ${stat.color}`} />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 uppercase text-sm">{stat.label}</span>
                    <span className="text-white font-bold text-xl">{user.stats[stat.key]}</span>
                  </div>
                </div>
                {user.stat_points > 0 && (
                  <Button
                    data-testid={`upgrade-${stat.key}`}
                    onClick={() => upgradeStat(stat.key)}
                    className="btn-system text-sm px-3 py-1"
                  >
                    +1
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Achievements */}
        <div className="quest-card p-6">
          <h2 className="text-xl font-bold text-white uppercase mb-6">Logros</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {achievements.map((ach) => (
              <div 
                key={ach.id} 
                className={`achievement-card p-4 border border-slate-700 ${ach.unlocked ? "unlocked bg-slate-900" : "locked bg-slate-950"}`}
              >
                <div className="flex items-center gap-3">
                  {ach.unlocked ? (
                    <Unlock className="w-6 h-6 text-yellow-500" />
                  ) : (
                    <Lock className="w-6 h-6 text-slate-600" />
                  )}
                  <div>
                    <h4 className="text-white font-bold">{ach.name}</h4>
                    <p className="text-slate-400 text-sm">{ach.description}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
};

// Shop Page
const ShopPage = () => {
  const { user, token, refreshUser } = useAuth();
  const [items, setItems] = useState([]);

  useEffect(() => {
    const fetchItems = async () => {
      try {
        const res = await axios.get(`${API}/shop/items`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setItems(res.data);
      } catch (e) {
        console.error(e);
      }
    };
    fetchItems();
  }, [token]);

  const buyItem = async (itemId) => {
    try {
      const res = await axios.post(
        `${API}/shop/buy`,
        { item_id: itemId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`[SISTEMA] ${res.data.message}`);
      await refreshUser();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Error");
    }
  };

  return (
    <Layout>
      <div data-testid="shop-page" className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <ShoppingBag className="w-8 h-8 text-yellow-500" />
            <h1 className="text-3xl font-black text-white uppercase">Tienda del Sistema</h1>
          </div>
          <div className="text-yellow-400 font-bold text-xl">{user?.gold} Oro</div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <div key={item.id} className="quest-card p-6 card-hover">
              <h3 className="text-lg font-bold text-white mb-2">{item.name}</h3>
              <p className="text-slate-400 text-sm mb-4">{item.description}</p>
              <div className="flex items-center justify-between">
                <span className="text-yellow-400 font-bold">{item.price} Oro</span>
                <Button
                  data-testid={`buy-${item.id}`}
                  onClick={() => buyItem(item.id)}
                  disabled={user?.gold < item.price}
                  className="btn-system text-sm"
                >
                  Comprar
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
};

// Guilds Page
const GuildsPage = () => {
  const { user, token, refreshUser } = useAuth();
  const [guilds, setGuilds] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [guildName, setGuildName] = useState("");
  const [guildDesc, setGuildDesc] = useState("");
  const [userGuild, setUserGuild] = useState(null);

  const fetchGuilds = async () => {
    try {
      const res = await axios.get(`${API}/guilds`);
      setGuilds(res.data);
      if (user?.guild_id) {
        const guildRes = await axios.get(`${API}/guilds/${user.guild_id}`);
        setUserGuild(guildRes.data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchGuilds();
  }, [user?.guild_id]);

  const createGuild = async () => {
    try {
      await axios.post(
        `${API}/guilds/create`,
        { name: guildName, description: guildDesc },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("[SISTEMA] Gremio creado");
      setShowCreate(false);
      setGuildName("");
      setGuildDesc("");
      await refreshUser();
      await fetchGuilds();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Error");
    }
  };

  const joinGuild = async (guildId) => {
    try {
      await axios.post(
        `${API}/guilds/join`,
        { guild_id: guildId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("[SISTEMA] Te has unido al gremio");
      await refreshUser();
      await fetchGuilds();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Error");
    }
  };

  const leaveGuild = async () => {
    try {
      await axios.post(
        `${API}/guilds/leave`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("[SISTEMA] Has abandonado el gremio");
      setUserGuild(null);
      await refreshUser();
      await fetchGuilds();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Error");
    }
  };

  return (
    <Layout>
      <div data-testid="guilds-page" className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Users className="w-8 h-8 text-green-500" />
            <h1 className="text-3xl font-black text-white uppercase">Gremios</h1>
          </div>
          {!user?.guild_id && (
            <Button
              data-testid="create-guild-btn"
              onClick={() => setShowCreate(true)}
              className="btn-system"
            >
              Crear Gremio
            </Button>
          )}
        </div>

        {/* User's Guild */}
        {userGuild && (
          <div className="quest-card p-6 border-green-500/30">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-green-400">Tu Gremio: {userGuild.name}</h2>
              <Button onClick={leaveGuild} className="btn-system text-red-400 border-red-500/50">
                Abandonar
              </Button>
            </div>
            <p className="text-slate-400 mb-4">{userGuild.description}</p>
            <div className="flex items-center gap-6 text-sm">
              <span className="text-slate-400">Líder: <span className="text-white">{userGuild.leader_name}</span></span>
              <span className="text-slate-400">Miembros: <span className="text-white">{userGuild.member_count}</span></span>
              <span className="text-slate-400">Nivel Total: <span className="text-blue-400">{userGuild.total_level}</span></span>
            </div>
            {userGuild.members_info && (
              <div className="mt-4 pt-4 border-t border-slate-800">
                <h4 className="text-slate-400 text-sm mb-2">Miembros:</h4>
                <div className="flex flex-wrap gap-2">
                  {userGuild.members_info.map((m) => (
                    <span key={m.id} className="px-3 py-1 bg-slate-800 text-slate-300 text-sm">
                      {m.hunter_name} (Nv.{m.level})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Guild List */}
        {!user?.guild_id && (
          <div className="space-y-4">
            {guilds.length === 0 ? (
              <div className="quest-card p-8 text-center">
                <p className="text-slate-400">No hay gremios disponibles. ¡Crea el primero!</p>
              </div>
            ) : (
              guilds.map((guild) => (
                <div key={guild.id} className="quest-card p-6 flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-white">{guild.name}</h3>
                    <p className="text-slate-400 text-sm">{guild.description}</p>
                    <div className="flex items-center gap-4 mt-2 text-sm">
                      <span className="text-slate-500">Líder: {guild.leader_name}</span>
                      <span className="text-slate-500">Miembros: {guild.member_count}</span>
                    </div>
                  </div>
                  <Button
                    data-testid={`join-guild-${guild.id}`}
                    onClick={() => joinGuild(guild.id)}
                    className="btn-system"
                  >
                    Unirse
                  </Button>
                </div>
              ))
            )}
          </div>
        )}

        {/* Create Guild Dialog */}
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogContent className="system-window">
            <DialogHeader>
              <DialogTitle className="text-white">Crear Gremio</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <label className="block text-slate-400 text-sm mb-2">Nombre del Gremio</label>
                <Input
                  data-testid="guild-name-input"
                  value={guildName}
                  onChange={(e) => setGuildName(e.target.value)}
                  className="input-system w-full"
                  placeholder="Sombras del Monarca"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Descripción</label>
                <Input
                  data-testid="guild-desc-input"
                  value={guildDesc}
                  onChange={(e) => setGuildDesc(e.target.value)}
                  className="input-system w-full"
                  placeholder="Un gremio para los más fuertes..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={() => setShowCreate(false)} className="btn-system">Cancelar</Button>
              <Button onClick={createGuild} className="btn-system-solid">Crear</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

// Ranking Page
const RankingPage = () => {
  const { user } = useAuth();
  const [hunters, setHunters] = useState([]);
  const [guildRanking, setGuildRanking] = useState([]);
  const [tab, setTab] = useState("hunters");

  useEffect(() => {
    const fetchRanking = async () => {
      try {
        const [huntersRes, guildsRes] = await Promise.all([
          axios.get(`${API}/ranking`),
          axios.get(`${API}/ranking/guilds`)
        ]);
        setHunters(huntersRes.data);
        setGuildRanking(guildsRes.data);
      } catch (e) {
        console.error(e);
      }
    };
    fetchRanking();
  }, []);

  return (
    <Layout>
      <div data-testid="ranking-page" className="space-y-6">
        <div className="flex items-center gap-4">
          <Trophy className="w-8 h-8 text-yellow-500" />
          <h1 className="text-3xl font-black text-white uppercase">Ranking Global</h1>
        </div>

        <Tabs value={tab} onValueChange={setTab} className="space-y-6">
          <TabsList className="bg-slate-900 border border-blue-500/20">
            <TabsTrigger value="hunters" className="data-[state=active]:bg-blue-500/20">Cazadores</TabsTrigger>
            <TabsTrigger value="guilds" className="data-[state=active]:bg-green-500/20">Gremios</TabsTrigger>
          </TabsList>

          <TabsContent value="hunters">
            <div className="quest-card overflow-hidden">
              <div className="grid grid-cols-12 gap-4 p-4 bg-slate-900 text-slate-400 text-sm uppercase tracking-wider">
                <div className="col-span-1">#</div>
                <div className="col-span-5">Cazador</div>
                <div className="col-span-2 text-center">Nivel</div>
                <div className="col-span-2 text-center">Rango</div>
                <div className="col-span-2 text-center">Misiones</div>
              </div>
              {hunters.map((hunter, i) => (
                <div 
                  key={hunter.id} 
                  className={`grid grid-cols-12 gap-4 p-4 border-t border-slate-800 ${hunter.id === user?.id ? "bg-blue-500/10" : ""}`}
                >
                  <div className="col-span-1 font-bold text-slate-500">
                    {i === 0 ? <Star className="w-5 h-5 text-yellow-500" /> : i + 1}
                  </div>
                  <div className="col-span-5">
                    <span className="text-white font-medium">{hunter.hunter_name}</span>
                    <span className="text-slate-500 text-sm ml-2">{hunter.title}</span>
                  </div>
                  <div className="col-span-2 text-center text-white font-bold">{hunter.level}</div>
                  <div className="col-span-2 text-center">
                    <span className={`rank-badge rank-badge-${hunter.rank.toLowerCase()}`}>{hunter.rank}</span>
                  </div>
                  <div className="col-span-2 text-center text-slate-400">{hunter.quests_completed}</div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="guilds">
            <div className="quest-card overflow-hidden">
              <div className="grid grid-cols-12 gap-4 p-4 bg-slate-900 text-slate-400 text-sm uppercase tracking-wider">
                <div className="col-span-1">#</div>
                <div className="col-span-5">Gremio</div>
                <div className="col-span-2 text-center">Miembros</div>
                <div className="col-span-2 text-center">Nivel Total</div>
                <div className="col-span-2 text-center">Líder</div>
              </div>
              {guildRanking.map((guild, i) => (
                <div key={guild.id} className="grid grid-cols-12 gap-4 p-4 border-t border-slate-800">
                  <div className="col-span-1 font-bold text-slate-500">
                    {i === 0 ? <Star className="w-5 h-5 text-yellow-500" /> : i + 1}
                  </div>
                  <div className="col-span-5 text-white font-medium">{guild.name}</div>
                  <div className="col-span-2 text-center text-slate-400">{guild.member_count}</div>
                  <div className="col-span-2 text-center text-blue-400 font-bold">{guild.total_level}</div>
                  <div className="col-span-2 text-center text-slate-400">{guild.leader_name}</div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
};

// Main App
function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster 
          position="top-center" 
          toastOptions={{
            className: "system-notification glass border border-blue-500/30",
            style: {
              background: "rgba(2, 6, 23, 0.95)",
              color: "white",
              border: "1px solid rgba(59, 130, 246, 0.3)"
            }
          }}
        />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/quests" element={<ProtectedRoute><QuestsPage /></ProtectedRoute>} />
          <Route path="/dungeons" element={<ProtectedRoute><DungeonsPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/shop" element={<ProtectedRoute><ShopPage /></ProtectedRoute>} />
          <Route path="/guilds" element={<ProtectedRoute><GuildsPage /></ProtectedRoute>} />
          <Route path="/ranking" element={<ProtectedRoute><RankingPage /></ProtectedRoute>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
