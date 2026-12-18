import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ExternalLink,
  Glasses,
  Box,
  ShieldAlert,
  Calendar,
  MapPin,
  AlertCircle,
} from 'lucide-react';
import { HISTORICAL_OUTBREAKS, PUBLIC_HEALTH_TOPICS, WHO_FACT_SHEET } from '../data/nipahData';
import { HistoricalMapSVG } from '../components/charts/HistoricalMapSVG';
import { OutbreakEvent } from '../types';
import { PathogenSelector } from '../components/dashboard/PathogenSelector';
import { SelectedPathogenBar } from '../components/dashboard/SelectedPathogenBar';
import {
  SUPPORTED_PATHOGENS,
  readStoredPathogen,
  writeStoredPathogen,
} from '../components/dashboard/supportedPathogens';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [selectedPathogen, setSelectedPathogen] = useState<string | null>(() => readStoredPathogen());
  const overviewAnchorRef = useRef<HTMLDivElement>(null);
  const userJustSelectedRef = useRef(false);
  const [selectedEvent, setSelectedEvent] = useState<OutbreakEvent>(
    HISTORICAL_OUTBREAKS.find((e) => e.id === 'in-kl-2018') ?? HISTORICAL_OUTBREAKS[0],
  );

  const activePathogen = SUPPORTED_PATHOGENS.find((p) => p.id === selectedPathogen) ?? null;

  const handleSelectPathogen = (pathogenId: string) => {
    userJustSelectedRef.current = true;
    writeStoredPathogen(pathogenId);
    setSelectedPathogen(pathogenId);
  };

  const handleChangePathogen = () => {
    userJustSelectedRef.current = false;
    writeStoredPathogen(null);
    setSelectedPathogen(null);
  };

  // Scroll gently to the revealed overview bar only if outside viewport after user click
  useEffect(() => {
    if (!selectedPathogen || !userJustSelectedRef.current) return;
    userJustSelectedRef.current = false;
    const timer = window.setTimeout(() => {
      const el = overviewAnchorRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top > window.innerHeight - 120) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [selectedPathogen]);

  const overviewFacts = [
    { label: 'Virus Name', value: WHO_FACT_SHEET.virusName },
    { label: 'Abbreviation', value: WHO_FACT_SHEET.abbreviation, mono: true },
    { label: 'Disease Category', value: WHO_FACT_SHEET.diseaseCategory },
    { label: 'First Identification', value: WHO_FACT_SHEET.firstIdentification, mono: true },
    { label: 'First Location', value: WHO_FACT_SHEET.firstLocation },
    { label: 'Natural Reservoir', value: WHO_FACT_SHEET.naturalReservoir },
    { label: 'Typical Incubation', value: '3–14 days (WHO: 4–14 d)', mono: true },
    { label: 'Est. Case Fatality', value: '40%–75%', mono: true, highlight: true },
  ];

  return (
    <div className="space-y-8">
      {/* SECTION D PROMINENT HERO: IMMERSIVE EXPLORER PREVIEW */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-xl overflow-hidden bg-immerse-bg border border-immerse-border text-white grid lg:grid-cols-12"
      >
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 self-start px-2.5 py-1 rounded border border-immerse-border bg-immerse-surface text-[10px] font-mono uppercase tracking-widest text-[#7ec9c6] mb-4">
            Immersive 3D &amp; Mobile VR Atlas
          </div>
          <h2 className="font-heading font-bold text-2xl sm:text-3xl lg:text-[34px] tracking-tight leading-tight">
            ENTER THE HUMAN BODY
          </h2>
          <p className="mt-3 text-sm text-slate-300 max-w-xl leading-relaxed">
            Explore an anatomically layered 3D human body with highlighted brain and lung regions,
            dedicated organ environments, and a full 360-degree microscopic educational world.
            Supports desktop, mobile touch, gyroscope head tracking, and Irusu Play VR stereoscopic mode.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => navigate('/explorer')}
              className="px-5 py-2.5 rounded bg-accent hover:bg-accent-hover text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Box className="w-4 h-4" />
              Explore in 3D
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate('/explorer?vr=setup')}
              className="px-5 py-2.5 rounded bg-immerse-surface border border-immerse-border hover:border-[#7ec9c6] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Glasses className="w-4 h-4 text-[#7ec9c6]" />
              Enter VR
            </button>
            <button
              onClick={() => navigate('/explorer?mode=microscopic')}
              className="px-4 py-2.5 rounded text-slate-300 hover:text-white text-xs font-mono border border-transparent hover:border-immerse-border transition-colors"
            >
              360° Microscopic →
            </button>
          </div>
        </div>

        {/* Immersive Preview Video */}
        <div
          onClick={() => navigate('/explorer')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigate('/explorer');
            }
          }}
          aria-label="Open Interactive 3D Explorer"
          className="lg:col-span-5 bg-immerse-bg border-t lg:border-t-0 lg:border-l border-immerse-border relative min-h-[260px] lg:min-h-[320px] overflow-hidden cursor-pointer group"
        >
          <video
            src="/environments/explorer-preview.mp4"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-immerse-bg/65 via-transparent to-transparent" />
          <div className="pointer-events-none absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-200/90">
            <span>Preview</span>
            <span>Click to Explore →</span>
          </div>
        </div>
      </motion.section>

      <AnimatePresence mode="wait" initial={false}>
        {!activePathogen ? (
          <motion.div
            key="pathogen-selector"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <PathogenSelector onSelectPathogen={handleSelectPathogen} />
          </motion.div>
        ) : (
          <motion.div
            key={`pathogen-overview-${activePathogen.id}`}
            ref={overviewAnchorRef}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-8 scroll-mt-20"
          >
            <SelectedPathogenBar
              pathogen={activePathogen}
              onChangePathogen={handleChangePathogen}
            />

      {/* SECTION A: VIRUS OVERVIEW */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-accent">
              Section A · Verified Public Health Profile
            </div>
            <h2 className="font-heading font-bold text-xl text-ink mt-0.5">
              Nipah Virus Overview
            </h2>
          </div>
          <a
            href={WHO_FACT_SHEET.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-accent hover:underline font-medium"
          >
            WHO Fact Sheet
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-line border border-line rounded-lg overflow-hidden">
          {overviewFacts.map((fact) => (
            <div key={fact.label} className="bg-surface p-4">
              <div className="text-[10px] font-mono uppercase tracking-wider text-muted">
                {fact.label}
              </div>
              <div
                className={`mt-1.5 text-sm font-semibold leading-snug ${
                  fact.highlight ? 'text-clinical' : 'text-ink'
                } ${fact.mono ? 'font-mono' : 'font-heading'}`}
              >
                {fact.value}
              </div>
            </div>
          ))}
        </div>

        {/* Verified Treatment & Vaccine Status Banner */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-surface border border-line flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-clinical shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <span className="font-heading font-semibold text-ink block mb-0.5">
                Treatment Status (Verified Guidance)
              </span>
              <span className="text-muted">{WHO_FACT_SHEET.treatmentStatus}</span>
            </div>
          </div>
          <div className="p-4 rounded-lg bg-surface border border-line flex items-start gap-3">
            <ShieldAlert className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <span className="font-heading font-semibold text-ink block mb-0.5">
                Vaccine Status (Verified Guidance)
              </span>
              <span className="text-muted">{WHO_FACT_SHEET.vaccineStatus}</span>
            </div>
          </div>
        </div>
        <p className="text-[11px] font-mono text-muted">
          Source: {WHO_FACT_SHEET.sourceUrl} · {WHO_FACT_SHEET.publicationNote}
        </p>
      </section>

      {/* SECTION C: HISTORICAL OUTBREAK TIMELINE & MAP */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-accent">
              Section C · Published Aggregate Surveillance
            </div>
            <h2 className="font-heading font-bold text-xl text-ink mt-0.5">
              Historical Outbreak Timeline &amp; Geography
            </h2>
          </div>
          <span className="text-[11px] font-mono text-muted">
            Selected published events (not a complete database)
          </span>
        </div>

        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-3">
            <HistoricalMapSVG
              events={HISTORICAL_OUTBREAKS}
              selectedId={selectedEvent.id}
              onSelect={setSelectedEvent}
            />

            {/* Selected Event Inspector */}
            <div className="p-4 rounded-lg bg-surface border border-line">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
                <div>
                  <span className="text-[10px] font-mono uppercase text-clinical font-semibold">
                    {selectedEvent.country} · {selectedEvent.reportingDate}
                  </span>
                  <h3 className="font-heading font-bold text-base text-ink">
                    {selectedEvent.region} ({selectedEvent.year}
                    {selectedEvent.endYear ? `–${selectedEvent.endYear}` : ''})
                  </h3>
                </div>
                <a
                  href={selectedEvent.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-mono text-accent hover:underline inline-flex items-center gap-1"
                >
                  {selectedEvent.sourceLabel}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 py-3 text-xs">
                <div>
                  <div className="text-[10px] font-mono uppercase text-muted">Published Cases</div>
                  <div className="font-mono font-semibold text-ink mt-0.5">
                    {selectedEvent.casesLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase text-muted">Deaths</div>
                  <div className="font-mono font-semibold text-ink mt-0.5">
                    {selectedEvent.deathsLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase text-muted">CFR</div>
                  <div className="font-mono font-semibold text-clinical mt-0.5">
                    {selectedEvent.cfrLabel}
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted leading-relaxed">{selectedEvent.transmissionNote}</p>
            </div>
          </div>

          {/* Interactive Timeline List */}
          <div className="lg:col-span-5 bg-surface border border-line rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-canvas border-b border-line text-[11px] font-mono uppercase tracking-wider text-muted flex justify-between">
              <span>Timeline Markers ({HISTORICAL_OUTBREAKS.length})</span>
              <span>Select Event</span>
            </div>
            <div className="max-h-[420px] overflow-y-auto divide-y divide-line">
              {HISTORICAL_OUTBREAKS.map((ev) => {
                const active = ev.id === selectedEvent.id;
                return (
                  <button
                    key={ev.id}
                    onClick={() => setSelectedEvent(ev)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors ${
                      active ? 'bg-accent-subtle/80 border-l-2 border-l-accent' : 'hover:bg-canvas/70'
                    }`}
                  >
                    <span className="font-mono font-semibold text-xs text-accent shrink-0 pt-0.5">
                      {ev.year}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-ink truncate">
                        {ev.country} — {ev.region}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-[10px] font-mono text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-2.5 h-2.5" />
                          {ev.reportingDate}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-2.5 h-2.5" />
                          {ev.cases !== null ? `${ev.cases} cases` : 'Recurrent'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION B: PUBLIC HEALTH OVERVIEW */}
      <section className="space-y-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-accent">
            Section B · Educational Clinical Context
          </div>
          <h2 className="font-heading font-bold text-xl text-ink mt-0.5">
            Public Health Overview
          </h2>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {PUBLIC_HEALTH_TOPICS.map((topic) => (
            <article key={topic.id} className="p-5 rounded-lg bg-surface border border-line flex flex-col">
              <div className="text-[10px] font-mono uppercase tracking-wider text-accent mb-1.5">
                {topic.category}
              </div>
              <h3 className="font-heading font-semibold text-sm text-ink">{topic.title}</h3>
              <p className="mt-2 text-xs text-muted leading-relaxed">{topic.summary}</p>
              <ul className="mt-3 pt-3 border-t border-line space-y-1.5 text-[11px] text-ink/85 flex-1">
                {topic.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2">
                    <span className="w-1 h-1 rounded-full bg-accent mt-1.5 shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
