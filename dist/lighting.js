// Shared by live maps and the offline 4K preview renderer.
export function mapLighting(layout){if(layout==='harbor')return {day:false,evening:true,background:0x91a7d1,fog:0xb0a4be,fogDensity:.00052,sunColor:0xffcfad,sunIntensity:1.65,sunDirection:[-38,65,25],skyColor:0xb8c9ee,groundColor:0x777887,hemisphereIntensity:1.8,sideColor:0xb8caff,sideIntensity:.8,sideDirection:[25,15,-30],environmentIntensity:.9,exposure:1.08};const day=layout!=='midnight';return {
 day,evening:false,background:day?0xb4d1e5:0x070c18,fog:day?0xb4d1e5:0x0b1325,fogDensity:day?.0007:.001,
 sunColor:day?0xfff3e1:0xb4c9ff,sunIntensity:day?2.85:2.35,sunDirection:[-38,65,25],
 skyColor:day?0xd9e9f5:0xd6e0ff,groundColor:day?0x969485:0x46516b,hemisphereIntensity:day?1.5:2.35,
 sideColor:day?0xc1d9ed:layout==='harbor'?0x39cde9:0xc09aff,sideIntensity:day?.65:1.55,sideDirection:[25,15,-30],
 environmentIntensity:day?.7:1.05,exposure:day?1.16:1.1
};}

export function bikeNeedsNightLift(layout){return layout==='midnight';}
