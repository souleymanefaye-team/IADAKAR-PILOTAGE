// Généré à partir de l'interface : IEF, communes, champs de collecte par rubrique.
// À tenir synchronisé avec public/index.html si vous modifiez les rubriques ou les champs.
const GEO={
 "Dakar-Plateau": [
  "Plateau",
  "Gorée",
  "Médina",
  "Fann-Point E-Amitié"
 ],
 "Grand Dakar": [
  "Grand Dakar",
  "Biscuiterie",
  "HLM",
  "Dieuppeul-Derklé",
  "Hann Bel-Air"
 ],
 "Parcelles Assainies": [
  "Parcelles Assainies",
  "Cambérène",
  "Patte d’Oie",
  "Grand Yoff"
 ],
 "Almadies": [
  "Ngor",
  "Ouakam",
  "Yoff",
  "Mermoz-Sacré-Cœur"
 ]
};
const F={"dipe":["sp","spv","g","f","ed","edf","pop"],"elem":["cl","g","f","ens","ensq","red","ab","cand","adm"],"cf":["cl","g","f","ens","ensq","red","ab","cand","adm"],"sec":["cl","g","f","ens","ensq","red","ab","cand","adm"],"daara":["dm","ce","g","f","fac","facf","cert"]};
const U={"elem":1,"cf":1,"sec":1};
const hs=s=>{let k=0;for(const ch of s)k=(k*31+ch.charCodeAt(0))|0;return (k>>>0).toString(36)};
export default {GEO,IEF:Object.keys(GEO),F,U,hs};
