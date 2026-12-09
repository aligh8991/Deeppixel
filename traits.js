// --- TRAITS.JS ---
const TRAITS = {
    // Species Traits
    'HUMAN_ADAPTABILITY': { name: 'Adaptability', modifiers: { woodGather: 1.1, buildSpeed: 1.1 } },
    'ORC_STRENGTH': { name: 'Brutish Strength', modifiers: { maxHealth: 1.5, damage: 1.4, speed: 0.9 } },
    'ELF_AGILITY': { name: 'Agility', modifiers: { speed: 1.3, woodGather: 1.2 } },
    'DWARF_TOUGHNESS': { name: 'Toughness', modifiers: { maxHealth: 1.2, stoneGather: 1.5, speed: 0.8 } },
    
    // Cultural Traits
    'MILITARISTIC': { name: 'Militaristic', modifiers: { aggression: 1.5, damage: 1.2 } },
    'PACIFIST': { name: 'Pacifist', modifiers: { aggression: 0.2, buildSpeed: 1.3 } }
};

// Helper to calculate modified stats
function getModifiedStat(baseValue, statName, speciesId, traitsList) {
    let modifier = 1.0;
    
    // Apply species base traits
    if (speciesId === 'ORC' && TRAITS['ORC_STRENGTH'].modifiers[statName]) {
        modifier *= TRAITS['ORC_STRENGTH'].modifiers[statName];
    }
    if (speciesId === 'ELF' && TRAITS['ELF_AGILITY'].modifiers[statName]) {
        modifier *= TRAITS['ELF_AGILITY'].modifiers[statName];
    }
    if (speciesId === 'DWARF' && TRAITS['DWARF_TOUGHNESS'].modifiers[statName]) {
        modifier *= TRAITS['DWARF_TOUGHNESS'].modifiers[statName];
    }
    if (speciesId === 'HUMAN' && TRAITS['HUMAN_ADAPTABILITY'].modifiers[statName]) {
        modifier *= TRAITS['HUMAN_ADAPTABILITY'].modifiers[statName];
    }

    // Apply cultural traits
    traitsList.forEach(t => {
        if (TRAITS[t] && TRAITS[t].modifiers[statName]) {
            modifier *= TRAITS[t].modifiers[statName];
        }
    });

    return baseValue * modifier;
}