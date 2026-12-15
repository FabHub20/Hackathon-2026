import type { Dictionary } from "@/lib/i18n/dictionaries";

/** « Un air de déjà-vu ? » 4-photo Corsican village fair bento gallery with hover zoom. */
export function FairPhotoGallery({ dict }: { dict: Dictionary }) {
  return (
    <section aria-labelledby="souv" className="mt-[72px] flex flex-col gap-5">
      <h2
        id="souv"
        className="disp m-0 text-[36px] font-extrabold leading-[1.05] text-text-dark sm:text-[44px]"
      >
        {dict.fair.galleryTitle}
      </h2>
      <p className="-mt-2 max-w-[60ch] text-[18px] text-text-body">{dict.fair.galleryIntro}</p>

      <div className="grid auto-rows-[200px] grid-cols-1 gap-[14px] sm:grid-cols-2 lg:grid-cols-4">
        <figure role="figure" aria-label={dict.fair.galleryAregno} className="tile relative m-0 rounded-[22px] sm:col-span-2 lg:col-span-2 lg:row-span-2">
          <div
            role="img"
            aria-label={dict.fair.galleryAregnoAlt}
            className="tile-media absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: 'url("/images/fairs/aregno.jpg")' }}
          />
          <figcaption className="absolute bottom-[14px] left-[14px] rounded-full bg-[rgba(40,18,58,0.85)] px-3 py-1 text-[15px] font-bold text-white">
            {dict.fair.galleryAregno}
          </figcaption>
        </figure>

        <figure role="figure" aria-label={dict.fair.galleryFrancardo} className="tile relative m-0 rounded-[22px] sm:col-span-2 lg:col-span-2">
          <div
            role="img"
            aria-label={dict.fair.galleryFrancardoAlt}
            className="tile-media absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: 'url("/images/fairs/francardo.jpg")' }}
          />
          <figcaption className="absolute bottom-[14px] left-[14px] rounded-full bg-[rgba(40,18,58,0.85)] px-3 py-1 text-[15px] font-bold text-white">
            {dict.fair.galleryFrancardo}
          </figcaption>
        </figure>

        <figure role="figure" aria-label={dict.fair.galleryVenaco} className="tile relative m-0 rounded-[22px]">
          <div
            role="img"
            aria-label={dict.fair.galleryVenacoAlt}
            className="tile-media absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: 'url("/images/fairs/venaco.jpg")' }}
          />
          <figcaption className="absolute bottom-[14px] left-[14px] rounded-full bg-[rgba(40,18,58,0.85)] px-3 py-1 text-[15px] font-bold text-white">
            {dict.fair.galleryVenaco}
          </figcaption>
        </figure>

        <figure role="figure" aria-label={dict.fair.galleryMusee} className="tile relative m-0 rounded-[22px]">
          <div
            role="img"
            aria-label={dict.fair.galleryMuseeAlt}
            className="tile-media absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: 'url("/images/fairs/musee-vezzani.jpg")' }}
          />
          <figcaption className="absolute bottom-[14px] left-[14px] rounded-full bg-[rgba(40,18,58,0.85)] px-3 py-1 text-[15px] font-bold text-white">
            {dict.fair.galleryMusee}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
