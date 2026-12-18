import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Box, LayoutDashboard, Glasses, ShieldAlert } from 'lucide-react';
import { LandingViralScene } from '../components/three/LandingViralScene';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Minimal Editorial Header */}
      <header className="h-16 px-5 lg:px-12 border-b border-line bg-surface/90 backdrop-blur flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-accent text-white flex items-center justify-center font-heading font-bold text-sm">
            BS
          </div>
          <div>
            <span className="font-heading font-bold text-base tracking-tight text-ink">BioScope</span>
            <span className="hidden sm:inline text-xs text-muted ml-2 border-l border-line pl-2">
              Interactive Nipah Research Atlas
            </span>
          </div>
        </div>

        <nav className="flex items-center gap-2 sm:gap-4 text-xs font-medium">
          <button
            onClick={() => navigate('/dashboard')}
            className="text-muted hover:text-ink transition-colors px-2 py-1"
          >
            Dashboard
          </button>
          <button
            onClick={() => navigate('/explorer')}
            className="px-3.5 py-2 rounded bg-accent text-white hover:bg-accent-hover transition-colors flex items-center gap-1.5"
          >
            <Box className="w-3.5 h-3.5" />
            <span>Explorer</span>
          </button>
        </nav>
      </header>

      {/* Asymmetrical Editorial Hero */}
      <main className="flex-1 grid lg:grid-cols-12 editorial-grid">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-6 flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-16 lg:py-16">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex items-center gap-2 self-start px-3 py-1 rounded border border-line bg-surface text-[11px] font-mono uppercase tracking-[0.12em] text-accent mb-7"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-clinical" />
            Nipah Virus | Interactive Research Atlas
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="font-heading font-bold text-4xl sm:text-5xl lg:text-[54px] leading-[1.06] tracking-[-0.03em] text-ink max-w-xl"
          >
            Explore Nipah.
            <br />
            <span className="text-accent">Understand its impact.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 text-base sm:text-[17px] leading-relaxed text-muted max-w-lg"
          >
            Explore published Nipah virus information, historical outbreaks, interactive human
            anatomy and immersive scientific visualizations through a unified research platform.
          </motion.p>

          {/* Actions */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="mt-9 flex flex-wrap items-center gap-3"
          >
            <button
              onClick={() => navigate('/explorer')}
              className="px-5 py-3 rounded bg-accent text-white hover:bg-accent-hover transition-colors text-sm font-semibold inline-flex items-center gap-2 shadow-sm"
            >
              Launch Explorer
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="px-5 py-3 rounded bg-surface border border-line text-ink hover:border-accent/40 hover:bg-accent-subtle/40 transition-colors text-sm font-semibold inline-flex items-center gap-2"
            >
              <LayoutDashboard className="w-4 h-4 text-accent" />
              Explore Dashboard
            </button>
            <button
              onClick={() => navigate('/explorer?vr=setup')}
              className="px-4 py-3 rounded bg-immerse-bg text-white hover:bg-immerse-surface transition-colors text-sm font-medium inline-flex items-center gap-2"
            >
              <Glasses className="w-4 h-4" />
              Mobile VR
            </button>
          </motion.div>

          {/* Grounded Reference Strip */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.36 }}
            className="mt-12 pt-6 border-t border-line grid grid-cols-3 gap-4 max-w-lg"
          >
            <div>
              <div className="text-[11px] font-mono uppercase text-muted">First Identified</div>
              <div className="font-heading font-bold text-lg text-ink mt-0.5">1998</div>
              <div className="text-[11px] text-muted">Malaysia</div>
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase text-muted">Reported CFR</div>
              <div className="font-heading font-bold text-lg text-clinical mt-0.5">40–75%</div>
              <div className="text-[11px] text-muted">WHO Fact Sheet</div>
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase text-muted">VR Modes</div>
              <div className="font-heading font-bold text-lg text-ink mt-0.5">3D + Stereo</div>
              <div className="text-[11px] text-muted">WebXR Fallback</div>
            </div>
          </motion.div>

          <div className="mt-6 flex items-start gap-2 text-[11px] text-muted max-w-lg">
            <ShieldAlert className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
            <span>
              Educational platform grounded in verified WHO public health documentation and
              synthetic demonstration data. Performs no mutation risk prediction, immune escape
              scoring, or pathogen optimization.
            </span>
          </div>
        </div>

        {/* RIGHT COLUMN: Premium 3D Educational Viral Illustration */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 p-4 sm:p-6 lg:p-8 flex flex-col"
        >
          <div className="flex-1 min-h-[380px] sm:min-h-[460px] lg:min-h-[580px] rounded-xl overflow-hidden border border-immerse-border bg-immerse-bg shadow-xl relative">
            <div className="absolute top-3.5 left-4 z-10 flex items-center gap-2 pointer-events-none">
              <span className="w-2 h-2 rounded-full bg-accent" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-immerse-muted">
                Enveloped Virion Concept (NiV Educational)
              </span>
            </div>
            <LandingViralScene />
          </div>
        </motion.div>
      </main>
    </div>
  );
};
