// Shared by live maps and the offline 4K preview renderer.
export function mapLighting(layout){if(layout==='harbor')return {day:false,evening:true,background:0x91a7d1,fog:0xb0a4be,fogDensity:.00052,sunColor:0xffcfad,sunIntensity:1.65,sunDirection:[-38,65,25],skyColor:0xb8c9ee,groundColor:0x777887,hemisphereIntensity:1.8,sideColor:0xb8caff,sideIntensity:.8,sideDirection:[25,15,-30],environmentIntensity:.9,exposure:1.08};const day=layout!=='midnight';return {
 day,evening:false,background:day?0xb4d1e5:0x050917,fog:day?0xb4d1e5:0x080d1e,fogDensity:day?.0007:.0012,
 sunColor:day?0xfff3e1:0x9fb8f0,sunIntensity:day?2.85:2.2,sunDirection:[-38,65,25],
 skyColor:day?0xd9e9f5:0xc9d9e5,groundColor:day?0x969485:0x536079,hemisphereIntensity:day?1.5:2.1,
 sideColor:day?0xc1d9ed:layout==='harbor'?0x39cde9:0xb677f5,sideIntensity:day?.65:1.4,sideDirection:[25,15,-30],
 environmentIntensity:day?.7:.95,exposure:day?1.16:1.05
};}

export function bikeNeedsNightLift(layout){return layout==='midnight';}
