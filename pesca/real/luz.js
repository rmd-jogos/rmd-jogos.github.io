/* ---------- horas do dia ----------
   sol: direção; alto/meio/baixo/frio: céu (topo, meio, horizonte do lado do sol, horizonte oposto); cor: brilho do sol no ar; forca: sol direto
   nuvLuz/nuvSombra: nuvens; solL/ambA/ambB: sol, céu e chão na serra; bruma: [r,g,b,quanto]; enche: [r,g,b,força] preenchimento no barco; acesa: janelas */
export const HORAS = {
  amanhecer: { sol: [-.36, .165, -1], luz: [-.85, .42, -.62], encheDe: [9, 4.5, 4.5], alto: [.02, .085, .30], meio: [.075, .19, .42], baixo: [.84, .43, .14], frio: [.26, .28, .42], cor: [.78, .47, .21], forca: 4.6, nuvens: .43, nuvLuz: [.86, .43, .15], nuvSombra: [.065, .115, .215],
    solL: [3.2, 1.75, .85], ambA: [.34, .46, .74], ambB: [.20, .17, .15], bruma: [.13, .20, .34, .0042], enche: [.86, .93, 1, .95], acesa: 1, nevoa: [.03, .14], expo: 1.08, ambiente: 1.0, agua: [.012, .044, .054], tom: [1, 1, 1] },
  dia: { sol: [.62, .90, .72], encheDe: [-6, 4, 7], alto: [.045, .19, .60], meio: [.20, .44, .86], baixo: [.58, .76, .92], frio: [.55, .74, .92], cor: [1.15, 1.08, .95], forca: 4.4, nuvens: .42, nuvLuz: [1.25, 1.2, 1.1], nuvSombra: [.42, .52, .68],
    solL: [2.7, 2.45, 2.05], ambA: [.42, .58, .88], ambB: [.26, .22, .16], bruma: [.24, .39, .62, .0015], enche: [1, .96, .9, .35], acesa: 0, nevoa: [.05, .02], expo: .80, ambiente: 1, agua: [.010, .072, .094], tom: [1.05, .985, .97] },
  entardecer: { sol: [.55, .17, -1], luz: [.95, .42, -.45], encheDe: [-4, 4.5, 8], alto: [.035, .085, .28], meio: [.12, .19, .34], baixo: [.95, .43, .15], frio: [.28, .25, .37], cor: [.88, .46, .20], forca: 4.2, nuvens: .45, nuvLuz: [1.0, .40, .12], nuvSombra: [.11, .10, .15],
    solL: [3.6, 1.7, .70], ambA: [.32, .38, .62], ambB: [.22, .16, .12], bruma: [.15, .18, .27, .0034], enche: [.84, .90, 1, .75], acesa: 1, nevoa: [.03, .10], expo: 1.12, ambiente: 1.05, agua: [.014, .040, .052], tom: [1, 1, 1] },
  // noite de lua cheia: a noite inteira de trabalho de Lucas 5:5
  noite: { sol: [-.30, .34, -1], luz: [-.75, .62, -.45], encheDe: [7, 5, 7], alto: [.006, .013, .045], meio: [.014, .030, .085], baixo: [.045, .075, .155], frio: [.022, .042, .10], cor: [.34, .42, .62], forca: 2.3, nuvens: .36, nuvLuz: [.17, .22, .34], nuvSombra: [.012, .022, .055],
    solL: [.20, .27, .45], ambA: [.045, .075, .16], ambB: [.02, .025, .04], bruma: [.022, .040, .088, .0036], enche: [1, .80, .56, .62], acesa: 1, nevoa: [.03, .12], expo: 1.28, ambiente: 1.5, agua: [.006, .026, .042], tom: [.97, 1, 1.05] }
};
