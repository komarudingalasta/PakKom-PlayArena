const identities=Object.freeze({
 "buzzer":{desc:"Adu kecepatan",tag:"REFLEKS",icon:'<path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zM10 21h4M3 5l2-2M21 5l-2-2"/>'},
 "round-robin":{desc:"Giliran menjawab",tag:"GILIRAN",icon:'<path d="M20 7a9 9 0 0 0-15-2L2 8m0-5v5h5M4 17a9 9 0 0 0 15 2l3-3m0 5v-5h-5"/>'},
 "throwing-question":{desc:"Lempar pertanyaan",tag:"STRATEGI",icon:'<path d="M22 2 9 15M22 2l-7 20-6-7-7-6z"/>'},
 "speed-quiz":{desc:"Cepat dan tepat",tag:"KECEPATAN",icon:'<circle cx="12" cy="13" r="8"/><path d="M12 9v5l3 2M9 2h6"/>'},
 "jeopardy":{desc:"Kategori dan poin",tag:"TAKTIK",icon:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M12 3v18"/>'},
 "elimination-quiz":{desc:"Bertahan hingga akhir",tag:"BERTAHAN",icon:'<path d="M12 2 21 6v6c0 5-9 10-9 10S3 17 3 12V6zM12 7v6M12 16h.01"/>'}
});
export function gameIdentity(id){const key=Object.hasOwn(identities,id)?id:"buzzer";return {id:key,...identities[key]}}
