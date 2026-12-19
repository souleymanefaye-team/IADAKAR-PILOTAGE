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
const F={"dipe":["sp","spv","g","f","ed","edf","pop"],"elem":["cl","g","f","ens","ensq","red","ab","cand","adm","tb_good","tb_bad","boards","offices","classrooms_functional","classrooms_nonfunctional"],"cf":["cl","g","f","ens","ensq","red","ab","cand","adm","tb_good","tb_bad","boards","offices","classrooms_functional","classrooms_nonfunctional"],"sec":["cl","g","f","ens","ensq","red","ab","cand","adm","tb_good","tb_bad","boards","offices","classrooms_functional","classrooms_nonfunctional"],"daara":["dm","ce","g","f","fac","facf","cert","tb_good","tb_bad","boards","offices","classrooms_functional","classrooms_nonfunctional"]};
const U={"elem":1,"cf":1,"sec":1};
const DIPE_REPORT_FIELDS=[
 "public_em","public_ctp","public_cpe","community_class","community_ctp","community_em","private_other",
 "elementary_schools","elementary_public_cpe",
 "activity_rooms","library_good","library_bad","toilets_good","toilets_bad","toilets_boys","toilets_girls",
 "director_office_good","director_office_bad","kitchen_store_good","kitchen_store_bad","adult_toilets_men","adult_toilets_women",
 "structures_wall","classes_ramps","hygiene_ramps","structures_canteen","structures_water","structures_electricity","structures_internet",
 "educator_m_public","educator_m_community","educator_m_private","educator_f_public","educator_f_community","educator_f_private",
 "language_m_french","language_m_english","language_m_arabic","language_f_french","language_f_english","language_f_arabic",
 "staff_housekeeper","staff_guardian","staff_surface_technician","staff_cook","staff_janitor","staff_driver",
 "boys_handicap","girls_handicap",
 "enrol_public_boys","enrol_public_girls","enrol_community_boys","enrol_community_girls","enrol_private_boys","enrol_private_girls",
 "section_small_boys","section_small_girls","section_medium_boys","section_medium_girls","section_large_boys","section_large_girls",
 "guides_distributed","activity_books_distributed",
 "curriculum_m_public","curriculum_m_community","curriculum_m_private","curriculum_f_public","curriculum_f_community","curriculum_f_private",
 "communication_boys_composed","communication_boys_succeeded","communication_girls_composed","communication_girls_succeeded",
 "mathematics_boys_composed","mathematics_boys_succeeded","mathematics_girls_composed","mathematics_girls_succeeded",
 "class_visits","supervision_bulletins","pedagogical_cells",
 "training_m_public","training_m_private","training_m_community","training_f_public","training_f_private","training_f_community",
 "functional_cge"
];
const hs=s=>{let k=0;for(const ch of s)k=(k*31+ch.charCodeAt(0))|0;return (k>>>0).toString(36)};
export default {GEO,IEF:Object.keys(GEO),F,U,DIPE_REPORT_FIELDS,hs};
