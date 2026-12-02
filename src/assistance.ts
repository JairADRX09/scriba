import type { ResourceKind } from "./ipc";

export const resourceLabels: Record<ResourceKind, string> = {
  idea: "Idea",
  character: "Personaje",
  place: "Lugar",
  event: "Acontecimiento",
  generic: "Otro recurso",
};

const open = {
  help: [
    "¿Quién sería la primera persona en verse afectada por esta idea?",
    "¿Qué cambiaría si la idea se manifiesta cuando nadie la espera?",
  ],
  inspiration: [
    "Explora la idea a través de alguien que se beneficia de ella.",
    "Plantea un momento en que la idea obligue a elegir entre dos compromisos.",
    "Imagina que la gente cuenta dos versiones incompatibles sobre su origen.",
  ],
};

const prompts: Partial<Record<ResourceKind, typeof open>> = {
  place: {
    help: [
      "¿Qué necesidad explica que la gente se acerque a este lugar?",
      "¿Quién se queda sin opciones cuando se interrumpe el acceso?",
    ],
    inspiration: [
      "Un camino útil cambia de manos y aparecen nuevas obligaciones.",
      "Un hito del paisaje es el último vestigio de un acuerdo olvidado.",
      "Un recurso estacional cambia quién puede quedarse allí.",
    ],
  },
  character: {
    help: [
      "¿Qué necesita conseguir esta persona antes de que termine el día?",
      "¿Qué promesa haría más difícil su decisión?",
    ],
    inspiration: [
      "Una obligación cotidiana choca con una lealtad antigua.",
      "Una habilidad útil deja de funcionar justo cuando otros dependen de ella.",
      "Un gesto aparentemente menor revela cuánto le importa alguien.",
    ],
  },
  event: {
    help: [
      "¿Quién comprende primero lo que ha cambiado?",
      "¿Qué consecuencia alcanzaría a alguien que no estuvo presente?",
    ],
    inspiration: [
      "El primer efecto es una demora que parece accidental.",
      "Dos testigos actúan de manera opuesta al ver lo mismo.",
      "La decisión que resuelve el problema inmediato crea una deuda.",
    ],
  },
};

export const placeTopics = {
  terrain: "Terreno y acceso",
  resources: "Recursos y abastecimiento",
  power: "Grupos y poder",
  past: "Historia y huellas",
};

export type PlaceTopic = keyof typeof placeTopics;

const placePrompts: Record<PlaceTopic, typeof open> = {
  terrain: {
    help: [
      "¿Qué recorrido cambia al llegar la estación más difícil?",
      "¿Qué detalle del terreno percibe alguien que llega por primera vez?",
    ],
    inspiration: [
      "Durante las lluvias, el sendero más corto queda aislado.",
      "El viento permite oír a quienes vienen de lejos antes de verlos.",
    ],
  },
  resources: {
    help: [
      "¿De dónde vienen el agua o los alimentos que sostienen este lugar?",
      "¿Qué cambia primero cuando falla el suministro?",
    ],
    inspiration: [
      "Una reserva comunal impone una obligación a quienes la usan.",
      "La escasez estacional cambia quién puede quedarse y quién necesita viajar.",
    ],
  },
  power: {
    help: [
      "¿Quién puede entrar o cruzar sin pedir permiso?",
      "¿Qué costumbre permite resolver las disputas sobre este lugar?",
    ],
    inspiration: [
      "Dos grupos aceptan límites distintos para el mismo paso.",
      "La autoridad recae en quien mantiene operativo un servicio cotidiano.",
    ],
  },
  past: {
    help: [
      "¿Qué huella visible dejó un acontecimiento que algunas personas prefieren olvidar?",
      "¿Quién interpreta esa huella de otra forma?",
    ],
    inspiration: [
      "La costumbre de rodear el lugar conserva el recuerdo de una pérdida.",
      "Una reparación antigua del paisaje servía a un propósito olvidado.",
    ],
  },
};

export function suggestions(
  kind: ResourceKind,
  mode: "help" | "inspiration",
  topic?: PlaceTopic,
): string[] {
  if (kind === "place" && topic) return placePrompts[topic][mode];
  return (prompts[kind] ?? open)[mode];
}
