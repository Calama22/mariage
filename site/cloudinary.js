// Petit utilitaire Cloudinary partagé par la galerie, le diaporama et l'upload.
// Tout se passe côté navigateur : aucun serveur à héberger.

const CL = window.MARIAGE_CONFIG;

const Cloudinary = {
  // Envoie un fichier (photo ou vidéo) vers Cloudinary via un preset non signé.
  // onProgress(percent) est appelé pendant le transfert.
  upload(file, onProgress) {
    return new Promise((resolve, reject) => {
      const form = new FormData();
      form.append('file', file);
      form.append('upload_preset', CL.uploadPreset);
      form.append('tags', CL.tag);

      const xhr = new XMLHttpRequest();
      // resource_type "auto" gère aussi bien les images que les vidéos.
      xhr.open('POST', `https://api.cloudinary.com/v1_1/${CL.cloudName}/auto/upload`);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
      };
      xhr.onload = () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText); } catch {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data?.error?.message || "Échec de l'envoi."));
      };
      xhr.onerror = () => reject(new Error('Connexion interrompue.'));
      xhr.send(form);
    });
  },

  // Récupère la liste des médias étiquetés, images + vidéos confondues,
  // triés du plus récent au plus ancien.
  async list() {
    const base = `https://res.cloudinary.com/${CL.cloudName}`;
    const bust = `?_=${Math.floor(Date.now() / 15000)}`; // contourne le cache (~15 s)

    async function fetchType(type) {
      try {
        const res = await fetch(`${base}/${type}/list/${CL.tag}.json${bust}`);
        if (!res.ok) return [];
        const data = await res.json();
        return (data.resources || []).map((r) => ({
          type: type === 'video' ? 'video' : 'image',
          publicId: r.public_id,
          format: r.format,
          version: r.version,
          createdAt: r.created_at ? Date.parse(r.created_at) : 0,
        }));
      } catch {
        return [];
      }
    }

    const [images, videos] = await Promise.all([fetchType('image'), fetchType('video')]);
    return [...images, ...videos].sort((a, b) => b.createdAt - a.createdAt);
  },

  // URL d'affichage plein format.
  // Les vidéos sont livrées en MP4/H.264 pour être lues par tous les
  // navigateurs (les .mov / HEVC des iPhone ne se lisent pas nativement).
  url(m) {
    const cn = CL.cloudName;
    if (m.type === 'video') {
      return `https://res.cloudinary.com/${cn}/video/upload/vc_h264/v${m.version}/${m.publicId}.mp4`;
    }
    return `https://res.cloudinary.com/${cn}/image/upload/v${m.version}/${m.publicId}.${m.format}`;
  },

  // URL de téléchargement : force l'enregistrement du fichier (fl_attachment).
  downloadUrl(m) {
    const cn = CL.cloudName;
    if (m.type === 'video') {
      return `https://res.cloudinary.com/${cn}/video/upload/fl_attachment:souvenir-audrey-yann,vc_h264/v${m.version}/${m.publicId}.mp4`;
    }
    return `https://res.cloudinary.com/${cn}/image/upload/fl_attachment:souvenir-audrey-yann/v${m.version}/${m.publicId}.${m.format}`;
  },

  // URL d'une vignette optimisée (photo : recadrée ; vidéo : image extraite).
  thumb(m, width = 500) {
    const cn = CL.cloudName;
    if (m.type === 'video') {
      // Génère une image (jpg) à partir de la vidéo pour la vignette.
      return `https://res.cloudinary.com/${cn}/video/upload/c_fill,w_${width},q_auto/v${m.version}/${m.publicId}.jpg`;
    }
    return `https://res.cloudinary.com/${cn}/image/upload/c_limit,w_${width},q_auto,f_auto/v${m.version}/${m.publicId}.${m.format}`;
  },
};
