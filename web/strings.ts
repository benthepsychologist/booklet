/*
 * The words a drawn booklet says, in the four interface languages, as written: French and Spanish are completed from
 * English, and Argentine Spanish from Spanish (words.ts).
 *
 * Effects: none
 */
export const STRINGS_SRC = {
  en: {
    ui: {
      imgNotShown: "Image not shown",
      imgMissing: "Image not shown: the file was not found.",
      imgBig: "Image not shown: the file is too big (the limit is 5 MB).",
      imgWrong: "Image not shown: the file is not the kind of image its name says.",
      imgFailed: "Image not shown: it could not be fetched.",
      imgBroken: "Image not shown: the file could not be drawn as an image.",
    },
    notice: {
      about: "About this module",
      license: "Licence",
      copyright: "Copyright",
      source: "Source",
      version: "Version",
    },
    question: {
      addOwn: "Add your own",
      check: "Check",
      right: "Right",
      notQuite: "Not quite",
      theAnswer: "The answer",
      liveRight: "Right.",
      liveNot: (a: unknown)=>`Not quite. The answer is ${a}.`,
    },
    dv: {
      empty: "Nothing to show here.",
      rows: (n: number)=>n===1?"1 row":`${n} rows`,
      tone: { good: "Good", warn: "Needs a look", bad: "Needs action" },
      chart: {
        numbers: "Show the numbers",
        bars: (n: number,lo: unknown,hi: unknown)=>`Bar chart, ${n===1?"1 bar":n+" bars"}, from ${lo} to ${hi}`,
        line: (n: number,names: unknown,lo: unknown,hi: unknown)=>`Line chart of ${names}, ${n===1?"1 point":n+" points"}, from ${lo} to ${hi}`
      },
    },
    cards: {
      hint: "Hint",
      solution: "Solution",
      questionsN: (n: number)=>`${n} question${n===1?"":"s"}`,
    },
    pages: {
      back: "Back",
      next: "Next",
    },
    reading: {
      kind: {
        note: "Note", abstract: "Summary", info: "Info", todo: "To do", tip: "Tip", important: "Important",
        success: "Success", question: "Question", warning: "Warning", failure: "Failure", danger: "Danger",
        bug: "Bug", example: "Example", quote: "Quote",
        diff: "Differs from your guide",
        law: "The law now",
        opinion: "An author’s view"
      },
      mark: (n: unknown)=>`Citation ${n}`,
      cite: (n: unknown)=>`Citation ${n}`,
      broken: (id: unknown)=>`No citation called “${id}” in this module`,
      close: "Close",
      unknownKind: (k: unknown)=>`This page does not know the kind “${k}”.`,
      noSource: (k: unknown)=>`The source “${k}” is not in this module`,
      page: (p: unknown)=>`Page ${p}`,
      verified: (d: unknown)=>`Verified on ${d}`,
      how: "Method",
      quoted: (s: unknown)=>`“${s}”`,
      notes: "Notes",
    },
  },
  fr: {
    ui: {
      imgNotShown: "Image non affichée",
      imgMissing: "Image non affichée : fichier introuvable.",
      imgBig: "Image non affichée : fichier trop volumineux (limite : 5 Mo).",
      imgWrong: "Image non affichée : le fichier ne correspond pas au type d’image indiqué par son nom.",
      imgFailed: "Image non affichée : elle n’a pas pu être récupérée.",
      imgBroken: "Image non affichée : le fichier n’a pas pu être dessiné comme une image.",
    },
    notice: {
      about: "À propos de ce module",
      license: "Licence",
      copyright: "Droit d’auteur",
      source: "Source",
      version: "Version",
    },
    question: {
      addOwn: "Ajoutez votre propre option",
      check: "Vérifier",
      right: "Juste",
      notQuite: "Pas tout à fait",
      theAnswer: "La réponse",
      liveRight: "Juste.",
      liveNot: (a: unknown)=>`Pas tout à fait. La réponse est ${a}.`,
    },
    dv: {
      empty: "Rien à afficher ici.",
      rows: (n: number)=>n===1?"1 ligne":`${n} lignes`,
      tone: { good: "Bon", warn: "À surveiller", bad: "À traiter" },
      chart: {
        numbers: "Afficher les chiffres",
        bars: (n: number,lo: unknown,hi: unknown)=>`Diagramme à barres, ${n===1?"1 barre":n+" barres"}, de ${lo} à ${hi}`,
        line: (n: number,names: unknown,lo: unknown,hi: unknown)=>`Graphique linéaire de ${names}, ${n===1?"1 point":n+" points"}, de ${lo} à ${hi}`
      },
    },
    cards: {
      hint: "Indice",
      solution: "Solution",
      questionsN: (n: number)=>`${n} question${n>1?"s":""}`,
    },
    pages: {
      back: "Précédent",
      next: "Suivant",
    },
    reading: {
      kind: {
        note: "Note", abstract: "Résumé", info: "Information", todo: "À faire", tip: "Astuce", important: "Important",
        success: "Réussite", question: "Question", warning: "Attention", failure: "Échec", danger: "Danger",
        bug: "Bogue", example: "Exemple", quote: "Citation",
        diff: "Diffère de votre guide",
        law: "Le droit en vigueur",
        opinion: "L’avis d’un auteur"
      },
      mark: (n: unknown)=>`Référence ${n}`,
      cite: (n: unknown)=>`Référence ${n}`,
      broken: (id: unknown)=>`Aucune référence « ${id} » dans ce module`,
      close: "Fermer",
      unknownKind: (k: unknown)=>`Cette page ne connaît pas le type « ${k} ».`,
      noSource: (k: unknown)=>`La source « ${k} » n’est pas dans ce module`,
      page: (p: unknown)=>`Page ${p}`,
      verified: (d: unknown)=>`Vérifiée le ${d}`,
      how: "Méthode",
      quoted: (s: unknown)=>`« ${s} »`,
      notes: "Notes",
    },
  },
  es: {
    ui: {
      imgNotShown: "Imagen no mostrada",
      imgMissing: "Imagen no mostrada: no se encontró el archivo.",
      imgBig: "Imagen no mostrada: el archivo es demasiado grande (el límite es 5 MB).",
      imgWrong: "Imagen no mostrada: el archivo no es del tipo de imagen que indica su nombre.",
      imgFailed: "Imagen no mostrada: no se pudo obtener.",
      imgBroken: "Imagen no mostrada: el archivo no se pudo dibujar como imagen.",
    },
    notice: {
      about: "Acerca de este módulo",
      license: "Licencia",
      copyright: "Derechos de autor",
      source: "Fuente",
      version: "Versión",
    },
    question: {
      addOwn: "Agrega tu propia opción",
      check: "Comprobar",
      right: "Correcto",
      notQuite: "No del todo",
      theAnswer: "La respuesta",
      liveRight: "Correcto.",
      liveNot: (a: unknown)=>`No del todo. La respuesta es ${a}.`,
    },
    dv: {
      empty: "Nada que mostrar aquí.",
      rows: (n: number)=>n===1?"1 fila":`${n} filas`,
      tone: { good: "Bien", warn: "Conviene revisarlo", bad: "Requiere acción" },
      chart: {
        numbers: "Mostrar los números",
        bars: (n: number,lo: unknown,hi: unknown)=>`Gráfico de barras, ${n===1?"1 barra":n+" barras"}, de ${lo} a ${hi}`,
        line: (n: number,names: unknown,lo: unknown,hi: unknown)=>`Gráfico de líneas de ${names}, ${n===1?"1 punto":n+" puntos"}, de ${lo} a ${hi}`
      },
    },
    cards: {
      hint: "Pista",
      solution: "Solución",
      questionsN: (n: number)=>`${n} pregunta${n===1?"":"s"}`,
    },
    pages: {
      back: "Anterior",
      next: "Siguiente",
    },
    reading: {
      kind: {
        note: "Nota", abstract: "Resumen", info: "Información", todo: "Por hacer", tip: "Consejo", important: "Importante",
        success: "Éxito", question: "Pregunta", warning: "Advertencia", failure: "Falla", danger: "Peligro",
        bug: "Error", example: "Ejemplo", quote: "Cita",
        diff: "Diferencia con tu guía",
        law: "Lo que rige hoy",
        opinion: "Opinión de autor"
      },
      mark: (n: unknown)=>`Cita ${n}`,
      cite: (n: unknown)=>`Cita ${n}`,
      broken: (id: unknown)=>`No hay ninguna cita “${id}” en este módulo`,
      close: "Cerrar",
      unknownKind: (k: unknown)=>`Esta página no conoce el tipo “${k}”.`,
      noSource: (k: unknown)=>`La fuente “${k}” no está en este módulo`,
      page: (p: unknown)=>`Página ${p}`,
      verified: (d: unknown)=>`Verificada el ${d}`,
      how: "Método",
      quoted: (s: unknown)=>`“${s}”`,
      notes: "Notas",
    },
  },
  "es-AR": {
    question: {
      addOwn: "Agregá tu propia opción",
    },
    dv: {
      empty: "No hay nada para mostrar acá.",
    },
  },
};
