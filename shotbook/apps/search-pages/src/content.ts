/**
 * Which pages there are, and the sentences written by hand for each. The ids are a chosen few, never a whole list of a
 * federation. A sentence holds no digit: `{name}` stands for a value of the catalogue (`valuesOf` in pages.ts).
 */
import type { GuideId } from '@rangefoundry/shotbook-guides'

export const languages = ['en', 'de'] as const
export type PageLanguage = (typeof languages)[number]
export type Sentences = Readonly<Record<PageLanguage, string>>

export const faces: Readonly<Record<string, Sentences>> = {
  'issf-10m-air-rifle': {
    en: 'The ten is only {ten} across, no more than a dot. Every ring is {step} wider than the one inside it. What counts as the hole is {gauge} wide, much more than the ten itself.',
    de: 'Die Zehn misst nur {ten} und ist kaum mehr als ein Punkt. Jeder Ring ist {step} breiter als der nächste innere. Als Loch zählt ein Kreis von {gauge}, viel größer als die Zehn selbst.',
  },
  'issf-10m-air-pistol': {
    en: 'The ten is {ten} across, so a whole hole of {gauge} fits inside it. Every ring is {step} wider than the one inside it. The black is {black} across and begins with ring {inBlack}.',
    de: 'Die Zehn misst {ten}: Ein ganzes Loch von {gauge} passt hinein. Jeder Ring ist {step} breiter als der nächste innere. Der Spiegel misst {black} und beginnt mit dem Ring {inBlack}.',
  },
  'issf-50m-rifle': {
    en: 'The black is {black} across and ends between two rings: ring {inBlack} is the first that lies whole inside it. The ten is {ten} across, and every ring is {step} wider than the one inside it. The example target in Shotbook is drawn from this face.',
    de: 'Der Spiegel misst {black} und endet zwischen zwei Ringen: Erst der Ring {inBlack} liegt ganz darin. Die Zehn misst {ten}, und jeder Ring ist {step} breiter als der nächste innere. Die Beispielscheibe in Shotbook ist nach dieser Scheibe gezeichnet.',
  },
  'issf-25m-precision-50m-pistol': {
    en: 'One sheet serves several distances. The ten is {ten} across, and each ring adds the same {step} again, up to {outer} for ring {first}. The black begins with ring {inBlack}.',
    de: 'Ein Blatt dient für mehrere Entfernungen. Die Zehn misst {ten}, und mit jedem Ring kommen noch einmal {step} dazu, bis {outer} beim Ring {first}. Der Spiegel beginnt mit dem Ring {inBlack}.',
  },
  'issf-25m-rapid-fire-pistol': {
    en: 'This target has fewer rings than most: it begins with ring {first}, which is {outer} across. The ten is {ten} across, and all rings lie in the black. The white lines on the left and right are marks, not rings.',
    de: 'Diese Scheibe hat weniger Ringe als die meisten: Sie beginnt mit dem Ring {first}, der {outer} misst. Die Zehn misst {ten}, und alle Ringe liegen im Spiegel. Die weißen Linien links und rechts sind Zeichen, keine Ringe.',
  },
  'bdmp-nr1-100m': {
    en: 'Several German federations use this target. The ten is {ten} across, and each ring adds the same {step} again. The black is {black} across and begins with ring {inBlack}.',
    de: 'Mehrere deutsche Verbände nutzen diese Scheibe. Die Zehn misst {ten}, und mit jedem Ring kommen noch einmal {step} dazu. Der Spiegel misst {black} und beginnt mit dem Ring {inBlack}.',
  },
  'bds-z9-25m-kurzwaffe': {
    en: 'The middle of this target is light: the two innermost rings are white inside the black. That makes it easy to tell from the ISSF precision target, whose rings have the same sizes. The ten is {ten} across, and each ring adds {step}.',
    de: 'Die Mitte dieser Scheibe ist hell: Die zwei innersten Ringe sind weiß im schwarzen Spiegel. Daran erkennst du sie neben der Präzisionsscheibe der ISSF, deren Ringe gleich groß sind. Die Zehn misst {ten}, und mit jedem Ring kommen {step} dazu.',
  },
  'nra-b-8': {
    en: 'The rings of this target are not evenly spaced: the farther out, the wider they get. So a table helps more here than a rule of thumb. It begins with ring {first} at {outer}, and the black holds the rings from {inBlack} up.',
    de: 'Die Ringe dieser Scheibe haben keine gleichen Abstände: Je weiter außen, desto breiter werden sie. Eine Tabelle hilft hier also mehr als eine Faustregel. Sie beginnt mit dem Ring {first} bei {outer}, und im Spiegel liegen die Ringe ab {inBlack}.',
  },
  'nra-sr': {
    en: 'This is the largest target on these pages: ring {first} is {outer} across. Every ring is {step} wider than the one inside it. Only the two innermost rings are black.',
    de: 'Das ist die größte Scheibe auf diesen Seiten: Der Ring {first} misst {outer}. Jeder Ring ist {step} breiter als der nächste innere. Nur die zwei innersten Ringe sind schwarz.',
  },
}

export const disciplines: Readonly<Record<string, Sentences>> = {
  'issf-10m-air-rifle': {
    en: '{name} is {shots} shots at {distance}. Tenths count here, so one ten can be worth more than another. At this distance the ten is only {ten} across.',
    de: '{name}: Das sind {shots} Schüsse auf {distance}. Hier zählen Zehntel, eine Zehn kann also mehr wert sein als eine andere. Die Zehn misst auf diese Entfernung nur {ten}.',
  },
  'issf-10m-air-pistol': {
    en: '{name} is {shots} shots at {distance}. Whole rings count, so {most} is the most there can be. The ten is {ten} across.',
    de: '{name}: Das sind {shots} Schüsse auf {distance}. Es zählen ganze Ringe, mehr als {most} sind also nicht möglich. Die Zehn misst {ten}.',
  },
  'issf-25m-pistol': {
    en: '{name} is {shots} shots at {distance}, in series of {series}. It has two stages, each with a target of its own: a precision stage and a rapid-fire stage. Whole rings count, so {most} is the most there can be.',
    de: '{name}: Das sind {shots} Schüsse auf {distance}, in Serien zu {series}. Es gibt zwei Teile, jeder mit einer eigenen Scheibe: einen Präzisionsteil und einen Schnellfeuerteil. Es zählen ganze Ringe, mehr als {most} sind also nicht möglich.',
  },
  'issf-50m-rifle-3-positions': {
    en: '{name} is {shots} shots at {distance}, in equal shares kneeling, prone and standing. All of them go on the same kind of target. Whole rings count, so {most} is the most there can be.',
    de: '{name}: Das sind {shots} Schüsse auf {distance}, zu gleichen Teilen kniend, liegend und stehend. Alle gehen auf die gleiche Art Scheibe. Es zählen ganze Ringe, mehr als {most} sind also nicht möglich.',
  },
  'issf-50m-rifle-prone': {
    en: '{name} is {shots} shots at {distance}, all lying down. Tenths count here, unlike the discipline with three positions, which uses the same target.',
    de: '{name}: Das sind {shots} Schüsse auf {distance}, alle im Liegen. Hier zählen Zehntel, anders als in der Disziplin mit drei Stellungen, die dieselbe Scheibe nutzt.',
  },
  'dsb-luftgewehr-auflage-10m': {
    en: '{name} is {shots} shots at {distance}. “Auflage” means that you shoot from a rest. At German and state championships, tenths count. The target is the one the ISSF uses for this distance, with a ten of {ten}.',
    de: '{name}: Das sind {shots} Schüsse auf {distance}. Auflage heißt: Du schießt aufgelegt. Bei Deutschen Meisterschaften und Landesmeisterschaften zählen Zehntel. Die Scheibe ist dieselbe wie bei der ISSF auf diese Entfernung, mit einer Zehn von {ten}.',
  },
  'dsb-zimmerstutzen-15m-30': {
    en: '{name} is {shots} shots at {distance}, in series of {series}. It is a German discipline with a target of its own, whose ten is {ten} across. Whole rings count, so {most} is the most there can be.',
    de: '{name}: Das sind {shots} Schüsse auf {distance} in Serien zu {series}. Die Disziplin hat eine eigene Scheibe, deren Zehn {ten} misst. Es zählen ganze Ringe, mehr als {most} sind also nicht möglich.',
  },
  'dsb-kk-sportgewehr-50m-3x20': {
    en: '{name} is {shots} shots at {distance}, in equal shares kneeling, prone and standing. The target is the one the ISSF uses for this distance. Whole rings count, so {most} is the most there can be.',
    de: '{name}: Das sind {shots} Schüsse auf {distance}, zu gleichen Teilen kniend, liegend und stehend. Die Scheibe ist dieselbe wie bei der ISSF auf diese Entfernung. Es zählen ganze Ringe, mehr als {most} sind also nicht möglich.',
  },
  'dsb-ordonnanzgewehr-100m': {
    en: '{name} is {shots} shots at {distance}, half of them prone and half standing. Sighting shots are unlimited before the match, and five before the standing part. The target is one that the ISSF uses at shorter distances, with a ten of {ten}. Whole rings count, so {most} is the most there can be without the final.',
    de: '{name}: Das sind {shots} Schüsse auf {distance}, die Hälfte liegend, die Hälfte stehend. Vor dem Wettkampf sind die Probeschüsse unbegrenzt, vor dem Teil im Stehen sind es fünf. Die Scheibe nutzt die ISSF für kürzere Entfernungen, ihre Zehn misst {ten}. Es zählen ganze Ringe, ohne Endkampf sind also nicht mehr als {most} möglich.',
  },
  'dsb-25m-pistole-9mm': {
    en: '{name} is {shots} shots at {distance}, in series of {series}. It has two parts that differ in the time for a series, each with a target of its own. Whole rings count, so {most} is the most there can be without the final.',
    de: '{name}: Das sind {shots} Schüsse auf {distance}, in Serien zu {series}. Es gibt zwei Teile, die sich in der Zeit für eine Serie unterscheiden, jeder mit einer eigenen Scheibe. Es zählen ganze Ringe, ohne Endkampf sind also nicht mehr als {most} möglich.',
  },
}

/** A guide: the answer in short, and what of its text says something without the app. The rest names buttons, or what the hole was made with. */
interface GuideContent {
  /** The last part of its address. */
  slug: Sentences
  opening: Sentences
  /** The places of its steps, and of the points below them, that the page shows. */
  steps: readonly number[]
  points: readonly number[]
}

export const guidePages: Readonly<Partial<Record<GuideId, GuideContent>>> = {
  numbers: {
    slug: { en: 'what-the-numbers-mean', de: 'was-die-zahlen-bedeuten' },
    opening: {
      en: 'A group has more than one size. The extreme spread is easy to measure, but it rests on two shots alone, and it can only grow as you add shots. The mean radius and the CEP use all shots, so chance moves them less. None of them says much without the number of shots behind it: few shots give a rough number, whichever one you read.',
      de: 'Eine Gruppe hat mehr als eine Größe. Der Streukreis ist leicht zu messen, beruht aber auf nur zwei Schüssen und wächst mit der Zahl der Schüsse. Der mittlere Radius und der CEP nutzen alle Schüsse, deshalb wirft der Zufall sie weniger hin und her. Ohne die Zahl der Schüsse sagt keiner viel: Wenige Schüsse ergeben eine grobe Zahl, egal welche du abliest.',
    },
    steps: [1, 2, 3, 5],
    points: [0, 1],
  },
  compare: {
    slug: { en: 'better-or-lucky', de: 'besser-oder-zufall' },
    opening: {
      en: 'You changed something, and the next group is smaller. That can be the change, or it can be luck: groups of few shots differ a lot even when nothing was changed. A difference says something only when it is larger than luck usually makes it. How many shots that takes depends on the difference: a large one shows early, a small one late or not at all.',
      de: 'Du hast etwas geändert, und die nächste Gruppe ist kleiner. Das kann an der Änderung liegen oder am Zufall: Gruppen aus wenigen Schüssen unterscheiden sich stark, auch wenn nichts geändert wurde. Ein Unterschied sagt erst etwas, wenn er größer ist, als der Zufall ihn meist macht. Wie viele Schüsse das braucht, hängt vom Unterschied ab: Ein großer zeigt sich früh, ein kleiner spät oder gar nicht.',
    },
    steps: [0],
    points: [0, 1, 2],
  },
  score: {
    slug: { en: 'how-a-hole-is-scored', de: 'wie-ein-loch-zaehlt' },
    opening: {
      en: 'A hole often lies across a line. Which ring counts then depends on the rules of the discipline, and there are three ways, shown below. The size of the hole matters too: paper tears, so many rules say how large a hole counts, and check it with a gauge. Shotbook uses that size for your discipline when the catalogue has it.',
      de: 'Ein Loch liegt oft auf einer Linie. Welcher Ring dann zählt, hängt von den Regeln der Disziplin ab, und es gibt drei Arten, die du unten siehst. Auch die Größe des Lochs spielt eine Rolle: Papier reißt, deshalb legen viele Regeln fest, wie groß ein Loch zählt, und prüfen es mit einem Schusslochprüfer. Shotbook nimmt diese Größe für deine Disziplin, wenn sie im Katalog steht.',
    },
    steps: [],
    points: [2, 4],
  },
}
