import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Calendar,
  Clock,
  Moon,
  ArrowRight,
  Shield,
  Star,
  MapPin
} from 'lucide-react';
import { ReservationMode } from '../ReservationForm.tsx';
import { useHotelSettings, SlideData } from '../../context/SettingsContext.tsx';
import restaurantRefugeHero from '../../assets/images/restaurant_refuge_hero_1798119983514.jpg';

export const HOTELIA_SLIDES: SlideData[] = [
  {
    id: 1,
    badge: 'Hôtel & Résidence de Prestige',
    title: 'Hôtel Le Refuge de Bongouanou',
    subtitle: 'L’élégance hôtelière et la sérénité au cœur du Moronou',
    description: 'Une parenthèse d’exception dans un écrin tropical préservé. Profitez de nos suites haut de gamme réservables à la nuitée (dès 10 000 FCFA) ou pour quelques heures (2 500 FCFA/h).',
    image: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=2000&q=85',
    startingPriceNight: 10000,
    startingPriceHour: 2500,
    ctaNightText: 'Réserver une Nuitée',
    ctaHourText: 'À l’Heure / Day-Use'
  },
  {
    id: 3,
    badge: 'Chambres & Suites Signature',
    title: 'Suites Exécutives & Panoramiques',
    subtitle: 'Confort absolu, literie d’art & technologies modernes',
    description: 'Des espaces pensés pour les voyageurs exigeants et les séjours d’affaires. Vue imprenable sur la nature environnante, insonorisation de pointe et service d’étage discret.',
    image: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=2000&q=85',
    startingPriceNight: 20000,
    startingPriceHour: 2500,
    ctaNightText: 'Réserver une Nuitée',
    ctaHourText: 'À l’Heure / Day-Use'
  },
  {
    id: 4,
    badge: 'Formule Day-Use & Courte Durée',
    title: 'Réservations à l’Heure',
    subtitle: '1h, 2h, 3h ou 4h de sérénité à tarif unique',
    description: 'Idéal pour une escale, une pause de travail en toute quiétude ou un instant de déconnexion. Tarif fixe et transparent de 2 500 FCFA par heure.',
    image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=2000&q=85',
    startingPriceNight: 10000,
    startingPriceHour: 2500,
    ctaNightText: 'Réserver une Nuitée',
    ctaHourText: 'À l’Heure / Day-Use'
  },
  {
    id: 5,
    badge: 'Gastronomie & Art Culinaire',
    title: 'Restaurant Le Refuge & Bar Lounge',
    subtitle: 'Haute gastronomie ivoirienne & cadre lumineux d’exception',
    description: 'Dégustez nos kédjénous en canari de terre cuite, poissons braisés nobles et créations gourmandes du Chef. Service raffiné en salle climatisée baignée de lumière, en terrasse ou livré en chambre.',
    image: restaurantRefugeHero,
    startingPriceNight: 10000,
    startingPriceHour: 2500,
    ctaNightText: 'Découvrir le Menu',
    ctaHourText: 'Commander un Repas'
  },
  {
    id: 6,
    badge: 'Bien-Être & Détente',
    title: 'Piscine & Spa Privé Oasis',
    subtitle: 'Une oasis de fraîcheur et de volupté',
    description: 'Bénéficiez d’un accès exclusif à nos installations bien-être lors de votre séjour, de jour comme sous le ciel étoilé de Bongouanou.',
    image: 'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=2000&q=85',
    startingPriceNight: 25000,
    startingPriceHour: 2500,
    ctaNightText: 'Réserver une Nuitée',
    ctaHourText: 'À l’Heure / Day-Use'
  }
];

interface HoteliaHeroSliderProps {
  onOpenBooking: (mode: ReservationMode) => void;
}

export const HoteliaHeroSlider: React.FC<HoteliaHeroSliderProps> = ({ onOpenBooking }) => {
  const { formatPrice, heroSlides } = useHotelSettings();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Filtrer les slides actifs configurés depuis le back-office
  const activeSlides = (heroSlides && heroSlides.length > 0 ? heroSlides : HOTELIA_SLIDES).filter(
    (s) => s.isActive !== false
  );
  const slides = activeSlides.length > 0 ? activeSlides : (heroSlides && heroSlides.length > 0 ? heroSlides : HOTELIA_SLIDES);

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const prevSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  // Sécurité pour réinitialiser l'index si la liste est modifiée
  useEffect(() => {
    if (currentSlide >= slides.length) {
      setCurrentSlide(0);
    }
  }, [slides.length, currentSlide]);

  // Défilement automatique toutes les 6 secondes
  useEffect(() => {
    if (isPaused || slides.length <= 1) return;
    const timer = setInterval(() => {
      nextSlide();
    }, 6000);
    return () => clearInterval(timer);
  }, [isPaused, nextSlide, slides.length]);

  const slide = slides[currentSlide] || slides[0];

  return (
    <section
      aria-label="Présentation Hôtel Le Refuge de Bongouanou"
      className="relative w-full bg-[#141311] font-sans select-none overflow-hidden border-b border-stone-800/80"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Split 2-colonnes : Texte éditorial net à gauche + Photo pure, éclatante et sans voile à droite */}
      <div className="max-w-[1600px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[540px] lg:min-h-[600px]">
        {/* Colonne Gauche : Contenu éditorial (contraste élevé sans recouvrir la photo) */}
        <div className="lg:col-span-5 order-2 lg:order-1 px-6 sm:px-10 lg:pl-12 lg:pr-10 py-10 lg:py-12 flex flex-col justify-between bg-[#141311]">
          {/* En-tête marque sobre */}
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-stone-800/80">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#C5A880]/15 border border-[#C5A880]/35 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-[#C5A880]" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-mono tracking-wider text-[#C5A880] block truncate">
                  Hôtel Le Refuge · Bongouanou
                </span>
                <span className="font-serif font-bold text-sm tracking-wide text-white block truncate">
                  Résidence de Prestige
                </span>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1 shrink-0 text-amber-400" title="Standard 4 Étoiles Supérieur">
              {[1, 2, 3, 4, 5].map((st) => (
                <Star key={st} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              ))}
            </div>
          </div>

          {/* Contenu principal du slide */}
          <div className="py-8 lg:py-6 space-y-4">
            <p className="text-xs font-medium tracking-wider text-[#E8D4B8]">
              {slide.badge}
            </p>

            <h1 className="text-3xl sm:text-4xl xl:text-5xl font-serif font-bold text-white tracking-tight leading-[1.12] text-balance">
              {slide.title}
            </h1>

            <p className="text-base sm:text-lg font-sans font-light text-[#E8D4B8] leading-snug">
              {slide.subtitle}
            </p>

            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-xl font-sans font-normal">
              {slide.description}
            </p>

            {/* Boutons d'action doubles */}
            <div className="pt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenBooking('nuitee')}
                className="px-5 py-3 rounded-xl bg-[#C5A880] hover:bg-[#d1b68f] text-slate-950 font-bold text-xs sm:text-sm transition-colors duration-200 shadow-lg flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Moon className="w-4 h-4 shrink-0" />
                <span>{slide.ctaNightText || 'Réserver une Nuitée'} · Dès {formatPrice(slide.startingPriceNight)}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenBooking('heures')}
                className="px-5 py-3 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-white border border-stone-600/80 font-semibold text-xs sm:text-sm transition-colors duration-200 flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Clock className="w-4 h-4 text-[#C5A880] shrink-0" />
                <span>{slide.ctaHourText || 'À l’Heure / Day-Use'} · {formatPrice(slide.startingPriceHour)}/h</span>
              </button>
            </div>
          </div>

          {/* Contrôles de navigation (hors de l'image pour laisser la photo 100% libre) */}
          <div className="pt-5 border-t border-stone-800/80 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              {slides.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setCurrentSlide(i)}
                  aria-label={`Aller au slide ${i + 1}`}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                    i === currentSlide ? 'w-8 bg-[#C5A880]' : 'w-2 bg-stone-600 hover:bg-stone-400'
                  }`}
                />
              ))}
              <span className="ml-2 text-xs font-mono tabular-nums text-stone-400">
                {String(currentSlide + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Slide Précédent"
                className="w-10 h-10 rounded-full bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={nextSlide}
                aria-label="Slide Suivant"
                className="w-10 h-10 rounded-full bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Colonne Droite : Photo 100% pure, éclatante, nette et SANS aucun cover / voile sombre */}
        <div className="lg:col-span-7 order-1 lg:order-2 relative w-full h-[320px] sm:h-[420px] lg:h-full overflow-hidden bg-stone-200">
          {slides.map((s, index) => (
            <div
              key={s.id}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                index === currentSlide ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <img
                src={s.image || HOTELIA_SLIDES[0].image}
                alt={s.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = HOTELIA_SLIDES[0].image;
                }}
                className={`w-full h-full object-cover object-[50%_20%] brightness-[1.05] contrast-[1.05] saturate-[1.12] transition-transform duration-7000 ease-out ${
                  index === currentSlide ? 'scale-100' : 'scale-105'
                }`}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Barre rapide de disponibilité placée sous le split (ne recouvre jamais la photo) */}
      <div className="bg-[#1C1B18] border-t border-stone-800">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#C5A880]/15 border border-[#C5A880]/30 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-[#C5A880]" />
            </div>
            <div>
              <span className="text-[11px] font-mono tracking-wider text-[#C5A880] font-semibold block">
                Disponibilités en temps réel
              </span>
              <p className="text-xs text-stone-300">
                Chambres climatisées, WiFi fibre, insonorisation 50 dB &amp; conciergerie 24h/24
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto">
            <button
              type="button"
              onClick={() => onOpenBooking('nuitee')}
              className="flex-1 md:flex-initial px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Moon className="w-3.5 h-3.5 text-[#C5A880]" />
              <span>Nuitée</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenBooking('heures')}
              className="flex-1 md:flex-initial px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Courte durée (1h – 4h)</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenBooking('nuitee')}
              className="px-5 py-2.5 rounded-xl bg-[#C5A880] text-slate-950 font-bold text-xs hover:bg-[#d1b68f] transition-colors flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Vérifier</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
