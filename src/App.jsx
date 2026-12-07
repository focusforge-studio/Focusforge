import React, { useState, useEffect, useRef } from 'react';
import {
  Flame, Zap, CheckCircle2, Circle, Play, Pause, RotateCcw,
  Volume2, VolumeX, Crown, Sparkles, Shield, Lock, Plus, Trash2,
  Send, TrendingUp, Award, Clock, Smartphone, Check
} from 'lucide-react';

// --- GÉNÉRATEUR AUDIO WEB AUDIO API (Bruit Brun, Pluie, Ondes 40Hz) ---
class FocusAudioEngine {
  constructor() {
    this.ctx = null;
    this.source = null;
    this.gainNode = null;
    this.isPlaying = false;
    this.currentType = null;
  }

  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
    }
  }

  stop() {
    if (this.source) {
      try {
        this.source.stop();
        this.source.disconnect();
      } catch (e) {}
      this.source = null;
    }
    if (this.osc2) {
      try {
        this.osc2.stop();
        this.osc2.disconnect();
      } catch (e) {}
      this.osc2 = null;
    }
    this.isPlaying = false;
    this.currentType = null;
  }

  play(type) {
    this.init();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.stop();

    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.value = 0.25;
    this.gainNode.connect(this.ctx.destination);

    if (type === 'brown' || type === 'rain') {
      const bufferSize = 2 * this.ctx.sampleRate;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (type === 'brown') {
          output[i] = (lastOut + (0.02 * white)) / 1.02;
          lastOut = output[i];
          output[i] *= 3.5;
        } else {
          output[i] = white * 0.4;
        }
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      if (type === 'rain') {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 950;
        noise.connect(filter);
        filter.connect(this.gainNode);
      } else {
        noise.connect(this.gainNode);
      }

      noise.start(0);
      this.source = noise;
    } else if (type === 'gamma') {
      // Battement binaural 40Hz (200Hz gauche / 240Hz droite)
      const merger = this.ctx.createChannelMerger(2);
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.frequency.value = 200;
      osc2.frequency.value = 240;
      osc1.connect(merger, 0, 0);
      osc2.connect(merger, 0, 1);
      merger.connect(this.gainNode);
      osc1.start();
      osc2.start();
      this.source = osc1;
      this.osc2 = osc2;
    }

    this.isPlaying = true;
    this.currentType = type;
  }
}

const audioEngine = new FocusAudioEngine();

const INITIAL_QUESTS = [
  { id: 1, title: 'Pas de téléphone pendant 45 min au réveil', xp: 50, done: false, tag: 'Détox' },
  { id: 2, title: '1 session Deep Work de 25 minutes', xp: 80, done: false, tag: 'Focus' },
  { id: 3, title: 'Boire 1,5L d’eau & couper les notifications', xp: 40, done: true, tag: 'Discipline' },
];

const COACH_RESPONSES = {
  flemme: "La motivation est une arnaque, seule la règle des 2 minutes compte. Lance juste un chrono de 5 minutes. Si tu veux arrêter après, tu as le droit. Mais commence maintenant.",
  urgence: "Mode Urgence activé : pose ton téléphone face contre table, coupe toutes les applis sociales et exécute UNE seule tâche pendant 25 minutes. Rien d'autre n'existe.",
  distraction: "Ton cerveau réclame de la dopamine facile. Respire 10 secondes, ferme les onglets inutiles et reviens sur ton objectif principal. Tu es aux commandes.",
  default: "Action immédiate. Choisis la tâche la plus importante de ta liste, lance le minuteur Focus et verrouille ton attention jusqu'à la fin du décompte."
};

export default function App() {
  const [tab, setTab] = useState('today');
  const [isPro, setIsPro] = useState(() => localStorage.getItem('ff_isPro') === 'true');
  const [xp, setXp] = useState(() => Number(localStorage.getItem('ff_xp')) || 340);
  const [streak, setStreak] = useState(() => Number(localStorage.getItem('ff_streak')) || 6);
  const [quests, setQuests] = useState(() => {
    const saved = localStorage.getItem('ff_quests');
    return saved ? JSON.parse(saved) : INITIAL_QUESTS;
  });
  const [newQuestTitle, setNewQuestTitle] = useState('');

  // Coach IA
  const [coachReply, setCoachReply] = useState("Prêt à forger ta journée ? Clique sur un déclencheur ou pose-moi une question.");
  const [coachInput, setCoachInput] = useState('');

  // Minuteur Focus
  const [duration, setDuration] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [activeSound, setActiveSound] = useState(null);

  // Paywall
  const [selectedPlan, setSelectedPlan] = useState('annual');
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);

  // Sauvegarde automatique locale (persistance réelle sur appareil)
  useEffect(() => {
    localStorage.setItem('ff_isPro', String(isPro));
    localStorage.setItem('ff_xp', String(xp));
    localStorage.setItem('ff_streak', String(streak));
    localStorage.setItem('ff_quests', JSON.stringify(quests));
  }, [isPro, xp, streak, quests]);

  // Gestion du compte à rebours
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setXp((x) => x + 100);
          audioEngine.stop();
          setActiveSound(null);
          return duration * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isRunning, duration]);

  const toggleQuest = (id) => {
    setQuests((prev) =>
      prev.map((q) => {
        if (q.id === id) {
          const nextDone = !q.done;
          setXp((x) => (nextDone ? x + q.xp : Math.max(0, x - q.xp)));
          return { ...q, done: nextDone };
        }
        return q;
      })
    );
  };

  const addQuest = (e) => {
    e.preventDefault();
    if (!newQuestTitle.trim()) return;
    setQuests((prev) => [
      ...prev,
      { id: Date.now(), title: newQuestTitle.trim(), xp: 50, done: false, tag: 'Perso' }
    ]);
    setNewQuestTitle('');
  };

  const deleteQuest = (id) => {
    setQuests((prev) => prev.filter((q) => q.id !== id));
  };

  const handleSoundSelect = (soundId, proOnly) => {
    if (proOnly && !isPro) {
      setTab('pro');
      return;
    }
    if (activeSound === soundId) {
      audioEngine.stop();
      setActiveSound(null);
    } else {
      audioEngine.play(soundId);
      setActiveSound(soundId);
    }
  };

  const handleCoachPreset = (key) => {
    setCoachReply(COACH_RESPONSES[key] || COACH_RESPONSES.default);
  };

  const handleCoachAsk = (e) => {
    e.preventDefault();
    if (!coachInput.trim()) return;
    const text = coachInput.toLowerCase();
    if (text.includes('flemme') || text.includes('fatigue')) {
      setCoachReply(COACH_RESPONSES.flemme);
    } else if (text.includes('tel') || text.includes('tiktok') || text.includes('réseau')) {
      setCoachReply(COACH_RESPONSES.distraction);
    } else {
      setCoachReply(`Objectif enregistré : "${coachInput}". Découpe-le en une action de 15 minutes et lance ton minuteur maintenant.`);
    }
    setCoachInput('');
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const level = Math.floor(xp / 250) + 1;
  const levelProgress = ((xp % 250) / 250) * 100;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col max-w-md mx-auto border-x border-zinc-900 shadow-2xl">
      {/* HEADER */}
      <header className="px-5 pt-6 pb-4 bg-zinc-950/90 backdrop-blur sticky top-0 z-20 border-b border-zinc-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
              <Zap className="w-5 h-5 text-white fill-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight flex items-center gap-1.5">
                FocusForge
                {isPro && (
                  <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                    PRO
                  </span>
                )}
              </h1>
              <p className="text-xs text-zinc-400">Niveau {level} • Forgeron de discipline</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 rounded-full text-xs font-semibold text-orange-400">
              <Flame className="w-3.5 h-3.5 fill-orange-500 text-orange-500" />
              <span>{streak}j</span>
            </div>
            <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 rounded-full text-xs font-semibold text-amber-300">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              <span>{xp} XP</span>
            </div>
          </div>
        </div>

        {/* Barre XP */}
        <div className="mt-3">
          <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-500"
              style={{ width: `${levelProgress}%` }}
            />
          </div>
        </div>
      </header>

      {/* CONTENU PRINCIPAL */}
      <main className="flex-1 px-5 py-5 pb-28 space-y-6 overflow-y-auto">
        {tab === 'today' && (
          <>
            {/* CARTE COACH IA */}
            <section className="bg-gradient-to-b from-zinc-900 to-zinc-900/60 border border-zinc-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-orange-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
                    Coach Discipline IA
                  </span>
                </div>
                <span className="text-[11px] text-zinc-500">En ligne</span>
              </div>

              <p className="text-sm text-zinc-200 leading-relaxed bg-zinc-950/70 p-3 rounded-xl border border-zinc-800/80">
                "{coachReply}"
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleCoachPreset('flemme')}
                  className="text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-3 py-1.5 rounded-lg transition"
                >
                  J'ai la flemme
                </button>
                <button
                  onClick={() => handleCoachPreset('urgence')}
                  className="text-xs bg-orange-500/15 hover:bg-orange-500/25 text-orange-300 border border-orange-500/30 px-3 py-1.5 rounded-lg transition"
                >
                  Mode urgence
                </button>
                <button
                  onClick={() => handleCoachPreset('distraction')}
                  className="text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-3 py-1.5 rounded-lg transition"
                >
                  Tenté par les réseaux
                </button>
              </div>

              <form onSubmit={handleCoachAsk} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={coachInput}
                  onChange={(e) => setCoachInput(e.target.value)}
                  placeholder="Écris ton blocage actuel..."
                  className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500"
                />
                <button
                  type="submit"
                  className="bg-orange-500 hover:bg-orange-600 text-white p-2 rounded-xl transition"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </section>

            {/* QUÊTES DU JOUR */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-sm text-zinc-300">Protocoles du jour</h2>
                <span className="text-xs text-zinc-500">
                  {quests.filter((q) => q.done).length}/{quests.length} terminés
                </span>
              </div>

              <div className="space-y-2.5">
                {quests.map((q) => (
                  <div
                    key={q.id}
                    className={`flex items-center justify-between p-3.5 rounded-2xl border transition ${
                      q.done
                        ? 'bg-zinc-900/40 border-zinc-800/60 opacity-65'
                        : 'bg-zinc-900 border-zinc-800'
                    }`}
                  >
                    <button
                      onClick={() => toggleQuest(q.id)}
                      className="flex items-center gap-3 text-left flex-1"
                    >
                      {q.done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-zinc-600 shrink-0" />
                      )}
                      <div>
                        <p className={`text-sm font-medium ${q.done ? 'line-through text-zinc-500' : 'text-zinc-100'}`}>
                          {q.title}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">
                            {q.tag}
                          </span>
                          <span className="text-[11px] font-semibold text-orange-400">+{q.xp} XP</span>
                        </div>
                      </div>
                    </button>
                    <button
                      onClick={() => deleteQuest(q.id)}
                      className="text-zinc-600 hover:text-red-400 p-1.5 transition"
                      aria-label="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={addQuest} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newQuestTitle}
                  onChange={(e) => setNewQuestTitle(e.target.value)}
                  placeholder="Ajouter un objectif (+50 XP)..."
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500"
                />
                <button
                  type="submit"
                  className="bg-zinc-800 hover:bg-zinc-700 text-white px-3.5 rounded-xl flex items-center justify-center transition"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </form>
            </section>
          </>
        )}

        {tab === 'focus' && (
          <section className="space-y-6">
            {/* MINUTEUR */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 text-center space-y-5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs font-medium">
                <Shield className="w-3.5 h-3.5" />
                <span>Bouclier Anti-Distraction</span>
              </div>

              <div className="text-6xl font-black tracking-tighter font-mono text-white py-2">
                {formatTime(secondsLeft)}
              </div>

              <div className="flex justify-center gap-2">
                {[15, 25, 45, 60].map((mins) => (
                  <button
                    key={mins}
                    onClick={() => {
                      setIsRunning(false);
                      setDuration(mins);
                      setSecondsLeft(mins * 60);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                      duration === mins
                        ? 'bg-orange-500 text-white'
                        : 'bg-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  onClick={() => setIsRunning(!isRunning)}
                  className="flex items-center gap-2 bg-white text-zinc-950 hover:bg-zinc-200 font-bold px-6 py-3 rounded-2xl transition shadow-lg"
                >
                  {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-zinc-950" />}
                  <span>{isRunning ? 'Pause' : 'Lancer Focus'}</span>
                </button>
                <button
                  onClick={() => {
                    setIsRunning(false);
                    setSecondsLeft(duration * 60);
                  }}
                  className="p-3 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
                >
                  <RotateCcw className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* STUDIO SONORE RÉEL */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-300 flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-orange-400" />
                  <span>Fréquences de Concentration</span>
                </h3>
                {activeSound && (
                  <button
                    onClick={() => {
                      audioEngine.stop();
                      setActiveSound(null);
                    }}
                    className="text-xs text-red-400 flex items-center gap-1"
                  >
                    <VolumeX className="w-3.5 h-3.5" /> Couper le son
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {[
                  { id: 'brown', name: 'Bruit Brun Profond', desc: 'Calme le mental & masque les bruits', pro: false },
                  { id: 'rain', name: 'Pluie Nocturne Filtrée', desc: 'Immersion douce longue durée', pro: true },
                  { id: 'gamma', name: 'Ondes Gamma 40Hz (Binaural)', desc: 'Hyper-focus cognitif (casque conseillé)', pro: true },
                ].map((s) => {
                  const locked = s.pro && !isPro;
                  const active = activeSound === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => handleSoundSelect(s.id, s.pro)}
                      className={`flex items-center justify-between p-4 rounded-2xl border text-left transition ${
                        active
                          ? 'bg-orange-500/15 border-orange-500 text-white'
                          : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{s.name}</span>
                          {s.pro && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400">
                              PRO
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-400 mt-0.5">{s.desc}</p>
                      </div>
                      {locked ? (
                        <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : active ? (
                        <span className="text-xs font-bold text-orange-400 animate-pulse">ACTIF</span>
                      ) : (
                        <Play className="w-4 h-4 text-zinc-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {tab === 'pro' && (
          <section className="space-y-5">
            <div className="text-center space-y-2 pt-2">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center mx-auto shadow-lg shadow-orange-500/25">
                <Crown className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-2xl font-extrabold">FocusForge PRO</h2>
              <p className="text-xs text-zinc-400 max-w-xs mx-auto">
                Débloque tout le potentiel de ta discipline et élimine définitivement la procrastination.
              </p>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3">
              {[
                'Fréquences audio illimitées (Pluie & Ondes Gamma 40Hz)',
                'Coach IA illimité avec protocoles anti-rechute',
                'Statistiques avancées & sauvegarde cloud multi-appareils',
                'Badges exclusifs & multiplicateur XP x2',
              ].map((feat, i) => (
                <div key={i} className="flex items-center gap-3 text-xs text-zinc-200">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                  <span>{feat}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setSelectedPlan('monthly')}
                className={`p-4 rounded-2xl border text-left transition ${
                  selectedPlan === 'monthly'
                    ? 'bg-orange-500/10 border-orange-500'
                    : 'bg-zinc-900 border-zinc-800'
                }`}
              >
                <p className="text-xs text-zinc-400 font-medium">Mensuel</p>
                <p className="text-xl font-extrabold mt-1">9,99 €</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">par mois</p>
              </button>

              <button
                onClick={() => setSelectedPlan('annual')}
                className={`p-4 rounded-2xl border text-left relative transition ${
                  selectedPlan === 'annual'
                    ? 'bg-orange-500/10 border-orange-500'
                    : 'bg-zinc-900 border-zinc-800'
                }`}
              >
                <span className="absolute -top-2.5 right-3 bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                  -50%
                </span>
                <p className="text-xs text-zinc-400 font-medium">Annuel</p>
                <p className="text-xl font-extrabold mt-1">59,99 €</p>
                <p className="text-[11px] text-emerald-400 mt-0.5">soit 4,99 € / mois</p>
              </button>
            </div>

            {isPro ? (
              <div className="bg-emerald-500/15 border border-emerald-500/30 rounded-2xl p-4 text-center space-y-2">
                <p className="text-sm font-bold text-emerald-300">Statut PRO Actif !</p>
                <p className="text-xs text-zinc-300">
                  Toutes les fréquences audio et fonctions avancées sont débloquées sur cet appareil.
                </p>
                <button
                  onClick={() => setIsPro(false)}
                  className="text-[11px] text-zinc-400 underline pt-1"
                >
                  Revenir en mode gratuit (test)
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setIsPro(true);
                  setCheckoutSuccess(true);
                }}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:opacity-95 text-white font-bold text-sm shadow-lg shadow-orange-500/25 transition"
              >
                Démarrer 7 jours d'essai gratuit
              </button>
            )}

            {checkoutSuccess && isPro && (
              <p className="text-center text-xs text-emerald-400">
                Abonnement activé ! Retourne dans l'onglet Focus pour tester les sons PRO.
              </p>
            )}
          </section>
        )}
      </main>

      {/* NAVIGATION BASSE */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-zinc-950/95 backdrop-blur border-t border-zinc-900 px-6 py-3 flex justify-around items-center z-30">
        <button
          onClick={() => setTab('today')}
          className={`flex flex-col items-center gap-1 text-xs font-medium transition ${
            tab === 'today' ? 'text-orange-400' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <TrendingUp className="w-5 h-5" />
          <span>Aujourd'hui</span>
        </button>

        <button
          onClick={() => setTab('focus')}
          className={`flex flex-col items-center gap-1 text-xs font-medium transition ${
            tab === 'focus' ? 'text-orange-400' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Clock className="w-5 h-5" />
          <span>Focus</span>
        </button>

        <button
          onClick={() => setTab('pro')}
          className={`flex flex-col items-center gap-1 text-xs font-medium transition ${
            tab === 'pro' ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Crown className="w-5 h-5" />
          <span>Passer PRO</span>
        </button>
      </nav>
    </div>
  );
}
