import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowRight, ArrowUpRight, Boxes, Palette, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { getImageUrl } from '../config/api';

const IMAGE_SLIDE_DURATION = 5000;
const SHOWCASE_INTERVAL = 4800;
const EASE = [0.22, 1, 0.36, 1];

const heroSlides = [
  { type: 'video', src: '/uploads/video/20260920_065151_0_UTC_0.mp4', label: 'Behind the scenes' },
  { type: 'video', src: '/uploads/video/PixVerse_V6_Image_Text_540P_Premium_corporate_.mp4', label: 'Blank to branded' },
  { type: 'video', src: '/uploads/video/PixVerse_V6_Image_Text_540P_Premium_corporate_-2.mp4', label: 'Precision printing' },
  { type: 'video', src: '/uploads/video/PixVerse_V6_Image_Text_540P_Premium_corporate_-3.mp4', label: 'Packed and delivered' },
].map((slide) => ({ ...slide, src: getImageUrl(slide.src) }));
heroSlides.push({ type: 'image', src: '/images/brand-showcase.png', label: 'Everything we make' });

const brandVideoPoster = getImageUrl(`/uploads/video/${encodeURIComponent('ChatGPT Image Sep 20, 2026 at 12_34_56 PM.png')}`);

const showcase = [
  { name: 'Executive gift box', category: 'Gift sets', image: '/images/box.png' },
  { name: 'Diary & signature pen', category: 'Office essentials', image: '/images/pen-diary.png' },
  { name: 'Engraved bottle & notebook', category: 'Drinkware', image: '/images/stell bolltel.png' },
  { name: 'Pen, keychain & cardholder', category: 'Accessories', image: '/images/keychain.png' },
  { name: 'Red welcome kit', category: 'Corporate gifting', image: '/images/box2.png' },
  { name: 'Premium white kit', category: 'Corporate gifting', image: '/images/box3.png' },
];

const brandStrip = [
  'Adidas', 'Wenger', 'Swiss Military', 'Portronics', 'Mokobara', 'Caslay', 'VIP',
  'Borosil', 'Milton', 'Skybags', 'American Tourister', 'Lewo',
];

const stats = [
  { to: 1000, suffix: '+', label: 'Businesses served' },
  { to: 1000, suffix: '+', label: 'Ways to customize' },
  { text: 'Bulk', label: 'Order friendly' },
];

// Headline line that slides up from behind a mask.
const MaskLine = ({ children, delay = 0, className = '' }) => (
  <span className="block overflow-hidden pb-[0.16em] -mb-[0.06em]">
    <motion.span
      className={`block ${className}`}
      initial={{ y: '115%', rotate: 2 }}
      animate={{ y: 0, rotate: 0 }}
      transition={{ duration: 1, delay, ease: EASE }}
    >
      {children}
    </motion.span>
  </span>
);

const CountUp = ({ to, suffix = '', delay = 0.9 }) => {
  const value = useMotionValue(0);
  const text = useTransform(value, (v) => `${Math.round(v).toLocaleString('en-IN')}${suffix}`);
  useEffect(() => {
    const controls = animate(value, to, { duration: 1.8, delay, ease: EASE });
    return () => controls.stop();
  }, [to, delay, value]);
  return <motion.span>{text}</motion.span>;
};

// Circular rotating text badge.
const SpinBadge = ({ reduceMotion }) => (
  <div className="relative h-28 w-28">
    <motion.svg
      viewBox="0 0 100 100"
      className="absolute inset-0 h-full w-full"
      animate={reduceMotion ? undefined : { rotate: 360 }}
      transition={{ duration: 26, repeat: Infinity, ease: 'linear' }}
    >
      <defs>
        <path id="hero-badge-circle" d="M 50,50 m -37,0 a 37,37 0 1,1 74,0 a 37,37 0 1,1 -74,0" />
      </defs>
      <text className="fill-white" style={{ fontSize: 9.4, letterSpacing: '0.22em', fontWeight: 700 }}>
        <textPath href="#hero-badge-circle">GIFTS THAT BUILD RELATIONSHIPS • CUSTOM BRANDED •</textPath>
      </text>
    </motion.svg>
    <span className="absolute inset-[30%] flex items-center justify-center rounded-full bg-brand-yellow text-brand-dark shadow-glow">
      <Sparkles className="h-5 w-5" />
    </span>
  </div>
);

const ProductStage = ({ products, reduceMotion }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const stageRef = useRef(null);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 110, damping: 16, mass: 0.6 });
  const sy = useSpring(my, { stiffness: 110, damping: 16, mass: 0.6 });
  const rotateY = useTransform(sx, [-0.5, 0.5], [11, -11]);
  const rotateX = useTransform(sy, [-0.5, 0.5], [-9, 9]);
  const glowX = useTransform(sx, [-0.5, 0.5], ['30%', '70%']);
  const glowY = useTransform(sy, [-0.5, 0.5], ['25%', '75%']);
  const glow = useTransform([glowX, glowY], ([x, y]) => `radial-gradient(circle at ${x} ${y}, rgba(255,210,63,0.38), transparent 62%)`);

  useEffect(() => {
    if (paused) return undefined;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % showcase.length), SHOWCASE_INTERVAL);
    return () => clearTimeout(timer);
  }, [index, paused]);

  const handleMove = (event) => {
    if (reduceMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    mx.set((event.clientX - rect.left) / rect.width - 0.5);
    my.set((event.clientY - rect.top) / rect.height - 0.5);
  };
  const handleLeave = () => { mx.set(0); my.set(0); setPaused(false); };

  const current = showcase[index];
  const next1 = showcase[(index + 1) % showcase.length];
  const next2 = showcase[(index + 2) % showcase.length];
  const fresh = products.filter((p) => p.href).slice(0, 3);

  return (
    <div
      ref={stageRef}
      onMouseMove={handleMove}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={handleLeave}
      className="relative mx-auto w-full min-w-0 max-w-[420px] select-none lg:max-w-[430px]"
      style={{ perspective: 1400 }}
    >
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 1.1, delay: 0.35, ease: EASE }}
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative"
      >
        {/* backdrop glow that follows the cursor */}
        <motion.div
          aria-hidden="true"
          className="absolute -inset-10 -z-10 rounded-[60px] opacity-80 blur-3xl"
          style={{ background: glow }}
        />

        {/* card stack behind */}
        <div className="absolute inset-0" style={{ transform: 'translateZ(-70px)' }}>
          <div className="absolute inset-0 origin-bottom-left translate-x-7 -translate-y-3 rotate-[7deg] scale-[0.93] overflow-hidden rounded-[34px] border border-white/15 opacity-50">
            <img src={next2.image} alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-black/45" />
          </div>
        </div>
        <div className="absolute inset-0" style={{ transform: 'translateZ(-35px)' }}>
          <div className="absolute inset-0 origin-bottom-right -translate-x-6 translate-y-2 -rotate-[5deg] scale-[0.96] overflow-hidden rounded-[34px] border border-white/20 opacity-75">
            <img src={next1.image} alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-black/30" />
          </div>
        </div>

        {/* main card */}
        <div className="relative aspect-[4/5] overflow-hidden rounded-[34px] border border-white/30 bg-ink-900 shadow-[0_50px_120px_-30px_rgba(0,0,0,0.95)]">
          <AnimatePresence initial={false}>
            <motion.img
              key={current.image}
              src={current.image}
              alt={current.name}
              initial={{ opacity: 0, scale: 1.18 }}
              animate={{ opacity: 1, scale: 1.02 }}
              exit={{ opacity: 0 }}
              transition={{ opacity: { duration: 0.9 }, scale: { duration: SHOWCASE_INTERVAL / 1000 + 1.2, ease: 'linear' } }}
              className="absolute inset-0 h-full w-full object-cover"
            />
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/5 to-black/25" />
          <div className="absolute inset-0 rounded-[34px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]" />

          <div className="absolute right-5 top-5 flex items-center gap-2 rounded-full glass-dark px-3 py-1.5 text-[11px] font-bold tracking-widest text-white">
            <span className="text-brand-yellow">{String(index + 1).padStart(2, '0')}</span>
            <span className="h-px w-4 bg-white/40" />
            <span className="text-white/60">{String(showcase.length).padStart(2, '0')}</span>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-6">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.name}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.45 }}
              >
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-brand-yellow">{current.category}</p>
                <div className="mt-2 flex items-end justify-between gap-3">
                  <p className="font-display text-2xl font-extrabold leading-tight text-white">{current.name}</p>
                  <Link
                    to="/shop"
                    aria-label="Browse the shop"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-brand-dark transition hover:scale-110 hover:bg-brand-yellow"
                  >
                    <ArrowUpRight className="h-5 w-5" />
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
            <div className="mt-5 h-[3px] overflow-hidden rounded-full bg-white/20">
              <motion.span
                key={`${index}-${paused}`}
                className="block h-full origin-left rounded-full bg-brand-yellow"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: paused ? 0 : 1 }}
                transition={{ duration: paused ? 0 : SHOWCASE_INTERVAL / 1000, ease: 'linear' }}
              />
            </div>
          </div>
        </div>

        {/* floating layer */}
        <div className="pointer-events-none absolute -left-12 -top-10 hidden sm:block" style={{ transform: 'translateZ(90px)' }}>
          <motion.div
            animate={reduceMotion ? undefined : { y: [0, -10, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            className="rounded-full bg-black/55 p-1 backdrop-blur-xl ring-1 ring-white/15"
          >
            <SpinBadge reduceMotion={reduceMotion} />
          </motion.div>
        </div>

        <div className="absolute -left-10 top-[46%] hidden sm:block" style={{ transform: 'translateZ(70px)' }}>
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={reduceMotion ? { opacity: 1, x: 0 } : { opacity: 1, x: 0, y: [0, 9, 0] }}
            transition={{ opacity: { delay: 1.1, duration: 0.6 }, x: { delay: 1.1, duration: 0.6 }, y: { duration: 5.2, repeat: Infinity, ease: 'easeInOut' } }}
            className="flex items-center gap-3 rounded-2xl border border-white/20 bg-slate-950/70 p-3 pr-5 shadow-2xl shadow-black/40 backdrop-blur-xl"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-yellow text-brand-dark"><Palette className="h-5 w-5" /></span>
            <div>
              <p className="text-xs font-bold text-white">Print · Engrave · Emboss</p>
              <p className="mt-0.5 text-[10px] text-white/55">Your logo on every piece</p>
            </div>
          </motion.div>
        </div>

        {fresh.length > 0 && (
          <div className="absolute -bottom-7 -right-5 hidden sm:block" style={{ transform: 'translateZ(100px)' }}>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: [0, -8, 0] }}
              transition={{ opacity: { delay: 1.3, duration: 0.6 }, y: { duration: 5.8, repeat: Infinity, ease: 'easeInOut' } }}
            >
              <Link
                to="/shop"
                className="flex items-center gap-3 rounded-2xl border border-white/20 bg-slate-950/75 p-2.5 pr-4 shadow-2xl shadow-black/40 backdrop-blur-xl transition hover:border-brand-yellow/60"
              >
                <div className="flex -space-x-2.5">
                  {fresh.map((p) => (
                    <img key={p.href} src={p.image} alt="" className="h-10 w-10 rounded-full border-2 border-slate-950 bg-white object-cover" />
                  ))}
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Fresh in the shop</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[10px] text-brand-yellow">
                    New arrivals <ArrowRight className="h-3 w-3" />
                  </p>
                </div>
              </Link>
            </motion.div>
          </div>
        )}
      </motion.div>

      {/* thumbnail rail */}
      <div className="mt-8 flex items-center justify-center gap-2.5">
        {showcase.map((item, i) => (
          <button
            key={item.image}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Show ${item.name}`}
            className={`relative h-11 w-11 overflow-hidden rounded-xl transition-all duration-300 ${i === index ? 'scale-110 ring-2 ring-brand-yellow ring-offset-2 ring-offset-black' : 'opacity-55 ring-1 ring-white/20 hover:opacity-100'}`}
          >
            <img src={item.image} alt="" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
};

const HeroSection = ({ products = [] }) => {
  const reduceMotion = useReducedMotion();
  const [activeSlide, setActiveSlide] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef(null);
  const currentSlide = heroSlides[activeSlide];

  const advanceSlide = () => setActiveSlide((i) => (i + 1) % heroSlides.length);

  useEffect(() => {
    if (currentSlide.type !== 'video') return;
    const el = videoRef.current;
    if (!el) return;
    el.src = currentSlide.src;
    el.load();
    el.play().catch(() => {});
  }, [activeSlide, currentSlide]);

  useEffect(() => {
    if (currentSlide.type !== 'image') return undefined;
    const timer = setTimeout(advanceSlide, IMAGE_SLIDE_DURATION);
    return () => clearTimeout(timer);
  }, [activeSlide, currentSlide]);

  return (
    <section className="relative -mt-20 overflow-hidden bg-brand-dark text-white">
      {/* ---------- cinematic background ---------- */}
      <div className="absolute inset-0">
        {currentSlide.type === 'video' ? (
          <video
            ref={videoRef}
            className="h-full w-full scale-105 object-cover"
            poster={brandVideoPoster}
            autoPlay
            muted={isMuted}
            playsInline
            onEnded={advanceSlide}
          />
        ) : (
          <img src={currentSlide.src} alt={currentSlide.label} className="h-full w-full object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/75 to-black/60" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/60" />
        <div className="absolute inset-0 bg-grid-dark mask-radial opacity-30" />
        <motion.div
          aria-hidden="true"
          className="absolute -right-40 top-10 h-[640px] w-[640px] rounded-full bg-brand-yellow/20 blur-[130px]"
          animate={reduceMotion ? undefined : { x: [0, -60, 0], y: [0, 50, 0], scale: [1, 1.15, 1] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          aria-hidden="true"
          className="absolute -left-52 bottom-0 h-[520px] w-[520px] rounded-full bg-brand-gold/15 blur-[130px]"
          animate={reduceMotion ? undefined : { x: [0, 70, 0], y: [0, -40, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        />
        {/* film grain */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07] mix-blend-overlay"
          style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")" }}
        />
        {currentSlide.type === 'video' && (
          <div className="pointer-events-none absolute right-4 top-24 flex items-center rounded-full glass-dark px-3 py-1.5 sm:right-6 lg:right-8">
            <img src="/images/logo-mark.png" alt="Adihuman" className="h-4 w-auto sm:h-5" />
          </div>
        )}
      </div>

      {/* ---------- content ---------- */}
      <div className="relative mx-auto grid min-h-[100svh] w-full max-w-7xl grid-cols-1 items-center gap-14 px-4 pb-60 pt-32 sm:px-6 lg:min-h-[100svh] lg:grid-cols-[1.1fr_0.9fr] lg:gap-10 lg:px-8 lg:pb-52">
        <div className="relative z-10 min-w-0 max-w-3xl">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="mb-8 inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/[0.06] py-1.5 pl-2 pr-5 text-xs font-semibold text-white/85 backdrop-blur-xl"
          >
            <span className="flex items-center gap-1.5 rounded-full bg-brand-yellow px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-brand-dark">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-dark opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand-dark" />
              </span>
              New
            </span>
            Corporate gifting, made personal
          </motion.div>

          <h1 className="font-display text-[46px] font-extrabold leading-[0.96] tracking-tightest sm:text-7xl lg:text-[92px]">
            <MaskLine delay={0.15}>Put your brand in</MaskLine>
            <MaskLine delay={0.3}>
              <span className="relative inline-block">
                <span className="inline-block bg-gradient-to-r from-brand-yellow via-[#FFF3B8] to-brand-gold bg-clip-text pb-[0.1em] text-transparent">everyday</span>
                <svg aria-hidden="true" viewBox="0 0 300 18" preserveAspectRatio="none" className="absolute -bottom-1 left-0 h-[0.16em] w-full overflow-visible">
                  <motion.path
                    d="M3 12 C 55 3, 120 16, 180 8 S 270 5, 297 9"
                    fill="none"
                    stroke="#FFD23F"
                    strokeWidth="5"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 1.1, delay: 1.1, ease: EASE }}
                  />
                </svg>
              </span>
            </MaskLine>
            <MaskLine delay={0.45}>moments<span className="text-brand-yellow">.</span></MaskLine>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.75, ease: EASE }}
            className="mt-8 max-w-xl text-base leading-7 text-white/70 sm:text-lg sm:leading-8"
          >
            Custom T-shirts, premium gift sets, home accessories, electronics, bottles, mugs and more, made for your people and packed for your brand.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.9, ease: EASE }}
            className="mt-10 flex flex-col gap-3 sm:flex-row"
          >
            <Link to="/catalog-request" className="btn-primary group relative overflow-hidden !px-8 !py-4 !text-[15px]">
              <span className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-white/50 transition-all duration-700 group-hover:left-[130%]" />
              <span className="relative inline-flex items-center gap-2">
                Build your gift order <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
            <Link to="/shop" className="btn-glass group !px-8 !py-4 !text-[15px]">
              Explore products <ArrowUpRight className="h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.9, delay: 1.05 }}
            className="mt-14 flex max-w-xl items-stretch gap-0"
          >
            {stats.map((stat, i) => (
              <div key={stat.label} className={`flex-1 ${i > 0 ? 'border-l border-white/15 pl-6' : 'pr-6'}`}>
                <p className="font-display text-3xl font-extrabold text-white sm:text-4xl">
                  {stat.text ? stat.text : <CountUp to={stat.to} suffix={stat.suffix} delay={1 + i * 0.12} />}
                </p>
                <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45 sm:text-[11px]">{stat.label}</p>
              </div>
            ))}
          </motion.div>
        </div>

        <ProductStage products={products} reduceMotion={reduceMotion} />
      </div>

      {/* ---------- slide controls ---------- */}
      <div className="absolute inset-x-4 bottom-40 flex items-center justify-between gap-4 sm:inset-x-6 lg:bottom-40 lg:inset-x-8">
        <div className="inline-flex items-center gap-2 rounded-full glass-dark px-3.5 py-2">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-yellow opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand-yellow" />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-white">{currentSlide.label}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden gap-1.5 sm:flex">
            {heroSlides.map((slide, i) => (
              <button
                key={slide.src}
                type="button"
                onClick={() => setActiveSlide(i)}
                aria-label={`Show ${slide.label}`}
                className={`h-1.5 overflow-hidden rounded-full bg-white/20 transition-all duration-500 ${i === activeSlide ? 'w-12' : 'w-6 hover:bg-white/40'}`}
              >
                <span className={`block h-full rounded-full bg-brand-yellow transition-all duration-300 ${i === activeSlide ? 'w-full' : i < activeSlide ? 'w-full opacity-50' : 'w-0'}`} />
              </button>
            ))}
          </div>
          {currentSlide.type === 'video' && (
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? 'Unmute video' : 'Mute video'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full glass-dark text-white transition hover:bg-white/20"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>

      {/* ---------- brand strip ---------- */}
      <div className="absolute inset-x-0 bottom-[5.25rem] border-y border-white/10 bg-black/30 backdrop-blur-md">
        <div className="relative flex items-center overflow-hidden">
          <span className="relative z-10 hidden shrink-0 items-center gap-2 bg-black py-3.5 pl-8 pr-8 shadow-[12px_0_24px_8px_#000] text-[10px] font-bold uppercase tracking-[0.24em] text-brand-yellow md:flex">
            <Boxes className="h-3.5 w-3.5" /> On our shelf
          </span>
          <div className="flex w-max animate-scroll-left items-center gap-12 py-3.5 pr-12 pl-8" style={{ animationDuration: '38s' }}>
            {[...brandStrip, ...brandStrip].map((brand, i) => (
              <span key={`${brand}-${i}`} className="flex items-center gap-12 whitespace-nowrap font-display text-sm font-extrabold uppercase tracking-[0.18em] text-white/55">
                {brand}
                <span className="h-1 w-1 rounded-full bg-brand-yellow/70" />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
