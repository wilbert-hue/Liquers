const fs = require('fs');
const path = require('path');

// Years: 2021-2033
const years = [2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033];

// Geographies with their region grouping
const regions = {
  "North America": ["U.S.", "Canada"],
  "Europe": ["U.K.", "Germany", "Italy", "France", "Spain", "Russia", "Rest of Europe"],
  "Asia Pacific": ["China", "India", "Japan", "South Korea", "ASEAN", "Australia", "Rest of Asia Pacific"],
  "Latin America": ["Brazil", "Argentina", "Mexico", "Rest of Latin America"],
  "Middle East & Africa": ["GCC", "South Africa", "Rest of Middle East & Africa"]
};

// Flat segment types: segment name -> market share (sums to ~1.0 per type)
const flatSegmentTypes = {
  "By Product Type": {
    "Cream Liqueurs": 0.15,
    "Fruit Liqueurs": 0.18,
    "Herbal / Botanical Liqueurs": 0.12,
    "Nut-Based Liqueurs": 0.10,
    "Coffee Liqueurs": 0.14,
    "Chocolate / Cocoa Liqueurs": 0.11,
    "Anise Liqueurs": 0.08,
    "Bitters / Aperitif Liqueurs": 0.07,
    "Other Specialty Liqueurs": 0.05
  },
  "By Base Spirit": {
    "Whiskey-Based Liqueurs": 0.18,
    "Rum-Based Liqueurs": 0.20,
    "Brandy / Cognac-Based Liqueurs": 0.12,
    "Vodka-Based Liqueurs": 0.22,
    "Gin-Based Liqueurs": 0.08,
    "Tequila / Agave Spirit-Based Liqueurs": 0.07,
    "Neutral Spirit-Based Liqueurs": 0.10,
    "Other Spirit-Based Liqueurs": 0.03
  },
  "By Alcohol Content": {
    "Low Alcohol Liqueurs": 0.35,
    "Medium Alcohol Liqueurs": 0.45,
    "High Alcohol Liqueurs": 0.20
  },
  "By Origin": {
    "Domestic Liqueurs": 0.55,
    "Imported Liqueurs": 0.45
  },
  "By Price Range": {
    "Economy": 0.25,
    "Mid-Range": 0.35,
    "Premium": 0.22,
    "Super-Premium": 0.12,
    "Ultra-Premium / Luxury": 0.06
  },
  "By Application": {
    "Direct Consumption": 0.40,
    "Cocktail and Mixology Use": 0.30,
    "Gifting": 0.15,
    "Seasonal / Festive Consumption": 0.15
  }
};

// Nested segment type: parent -> children with shares within parent
const nestedSegmentTypes = {
  "By Distribution Channel": {
    "On-Trade": {
      share: 0.42,
      children: {
        "Bars": 0.35,
        "Pubs": 0.25,
        "Restaurants": 0.30,
        "Others": 0.10
      }
    },
    "Off-Trade": {
      share: 0.58,
      children: {
        "Supermarkets and Hypermarkets": 0.45,
        "Liquor Stores / Specialty Stores": 0.30,
        "Convenience Stores": 0.15,
        "Others": 0.10
      }
    }
  }
};

// Regional base values (USD Million) for 2021 - global liqueurs market ~$28B
const regionBaseValues = {
  "North America": 8500,
  "Europe": 7200,
  "Asia Pacific": 4800,
  "Latin America": 1200,
  "Middle East & Africa": 900
};

const countryShares = {
  "North America": { "U.S.": 0.88, "Canada": 0.12 },
  "Europe": { "U.K.": 0.16, "Germany": 0.20, "Italy": 0.14, "France": 0.15, "Spain": 0.10, "Russia": 0.08, "Rest of Europe": 0.17 },
  "Asia Pacific": { "China": 0.30, "India": 0.10, "Japan": 0.22, "South Korea": 0.08, "ASEAN": 0.12, "Australia": 0.10, "Rest of Asia Pacific": 0.08 },
  "Latin America": { "Brazil": 0.42, "Argentina": 0.12, "Mexico": 0.28, "Rest of Latin America": 0.18 },
  "Middle East & Africa": { "GCC": 0.40, "South Africa": 0.28, "Rest of Middle East & Africa": 0.32 }
};

const regionGrowthRates = {
  "North America": 0.048,
  "Europe": 0.042,
  "Asia Pacific": 0.065,
  "Latin America": 0.055,
  "Middle East & Africa": 0.052
};

const flatSegmentGrowthMultipliers = {
  "By Product Type": {
    "Cream Liqueurs": 1.02,
    "Fruit Liqueurs": 1.05,
    "Herbal / Botanical Liqueurs": 1.08,
    "Nut-Based Liqueurs": 1.06,
    "Coffee Liqueurs": 1.10,
    "Chocolate / Cocoa Liqueurs": 1.04,
    "Anise Liqueurs": 0.98,
    "Bitters / Aperitif Liqueurs": 1.12,
    "Other Specialty Liqueurs": 1.15
  },
  "By Base Spirit": {
    "Whiskey-Based Liqueurs": 1.05,
    "Rum-Based Liqueurs": 1.03,
    "Brandy / Cognac-Based Liqueurs": 1.02,
    "Vodka-Based Liqueurs": 1.06,
    "Gin-Based Liqueurs": 1.10,
    "Tequila / Agave Spirit-Based Liqueurs": 1.14,
    "Neutral Spirit-Based Liqueurs": 1.04,
    "Other Spirit-Based Liqueurs": 1.08
  },
  "By Alcohol Content": {
    "Low Alcohol Liqueurs": 1.08,
    "Medium Alcohol Liqueurs": 1.02,
    "High Alcohol Liqueurs": 0.98
  },
  "By Origin": {
    "Domestic Liqueurs": 1.03,
    "Imported Liqueurs": 1.05
  },
  "By Price Range": {
    "Economy": 0.95,
    "Mid-Range": 1.02,
    "Premium": 1.06,
    "Super-Premium": 1.10,
    "Ultra-Premium / Luxury": 1.14
  },
  "By Application": {
    "Direct Consumption": 1.02,
    "Cocktail and Mixology Use": 1.10,
    "Gifting": 1.05,
    "Seasonal / Festive Consumption": 1.08
  }
};

const nestedSegmentGrowthMultipliers = {
  "By Distribution Channel": {
    "On-Trade": 1.04,
    "Off-Trade": 1.02,
    "Bars": 1.06,
    "Pubs": 1.03,
    "Restaurants": 1.05,
    "Supermarkets and Hypermarkets": 1.04,
    "Liquor Stores / Specialty Stores": 1.02,
    "Convenience Stores": 1.08
  }
};

// Million liters per USD Million revenue
const volumePerMillionUSD = 0.85;

let seed = 42;
function seededRandom() {
  seed = (seed * 16807 + 0) % 2147483647;
  return (seed - 1) / 2147483646;
}

function addNoise(value, noiseLevel = 0.03) {
  return value * (1 + (seededRandom() - 0.5) * 2 * noiseLevel);
}

function roundTo1(val) {
  return Math.round(val * 10) / 10;
}

function roundToInt(val) {
  return Math.round(val);
}

function generateTimeSeries(baseValue, growthRate, roundFn) {
  const series = {};
  for (let i = 0; i < years.length; i++) {
    const year = years[i];
    const rawValue = baseValue * Math.pow(1 + growthRate, i);
    series[year] = roundFn(addNoise(rawValue));
  }
  return series;
}

function getGrowthMultiplier(segType, segName, parentName) {
  if (flatSegmentGrowthMultipliers[segType]) {
    return flatSegmentGrowthMultipliers[segType][segName] || 1.0;
  }
  const nested = nestedSegmentGrowthMultipliers[segType];
  if (!nested) return 1.0;
  return nested[segName] || nested[parentName] || 1.0;
}

function generateFlatSegments(geoBase, geoGrowth, isVolume) {
  const roundFn = isVolume ? roundToInt : roundTo1;
  const multiplier = isVolume ? volumePerMillionUSD : 1;
  const result = {};

  for (const [segType, segments] of Object.entries(flatSegmentTypes)) {
    result[segType] = {};
    for (const [segName, share] of Object.entries(segments)) {
      const segGrowth = geoGrowth * getGrowthMultiplier(segType, segName);
      const segBase = geoBase * multiplier * share;
      result[segType][segName] = generateTimeSeries(segBase, segGrowth, roundFn);
    }
  }

  return result;
}

function generateNestedSegments(geoBase, geoGrowth, isVolume) {
  const roundFn = isVolume ? roundToInt : roundTo1;
  const multiplier = isVolume ? volumePerMillionUSD : 1;
  const result = {};

  for (const [segType, parents] of Object.entries(nestedSegmentTypes)) {
    result[segType] = {};
    for (const [parentName, parentConfig] of Object.entries(parents)) {
      const parentShare = parentConfig.share;
      const parentGrowth = geoGrowth * getGrowthMultiplier(segType, parentName);
      const parentBase = geoBase * multiplier * parentShare;

      result[segType][parentName] = {};
      let childSum = 0;
      const childSeries = {};

      for (const [childName, childShare] of Object.entries(parentConfig.children)) {
        const childGrowth = geoGrowth * getGrowthMultiplier(segType, childName, parentName);
        const childBase = parentBase * childShare;
        const series = generateTimeSeries(childBase, childGrowth, roundFn);
        childSeries[childName] = series;
        childSum += series[2021];
      }

      // Parent aggregation = sum of children (with slight noise per year)
      const parentSeries = {};
      for (const year of years) {
        let total = 0;
        for (const child of Object.values(childSeries)) {
          total += child[year];
        }
        parentSeries[year] = roundFn(total);
      }
      Object.assign(result[segType][parentName], parentSeries);

      for (const [childName, series] of Object.entries(childSeries)) {
        result[segType][parentName][childName] = series;
      }
    }
  }

  return result;
}

function generateAllSegments(geoBase, geoGrowth, isVolume) {
  return {
    ...generateFlatSegments(geoBase, geoGrowth, isVolume),
    ...generateNestedSegments(geoBase, geoGrowth, isVolume)
  };
}

function generateData(isVolume) {
  const data = {};
  const roundFn = isVolume ? roundToInt : roundTo1;
  const multiplier = isVolume ? volumePerMillionUSD : 1;

  for (const [regionName, countries] of Object.entries(regions)) {
    const regionBase = regionBaseValues[regionName];
    const regionGrowth = regionGrowthRates[regionName];

    data[regionName] = {
      ...generateAllSegments(regionBase, regionGrowth, isVolume)
    };

    data[regionName]["By Country"] = {};
    for (const country of countries) {
      const cShare = countryShares[regionName][country];
      const countryGrowthVariation = 1 + (seededRandom() - 0.5) * 0.06;
      const countryBase = regionBase * cShare;
      const countryGrowth = regionGrowth * countryGrowthVariation;
      data[regionName]["By Country"][country] = generateTimeSeries(
        countryBase * multiplier,
        countryGrowth,
        roundFn
      );
    }

    for (const country of countries) {
      const cShare = countryShares[regionName][country];
      const countryBase = regionBase * cShare;
      const countryGrowthVariation = 1 + (seededRandom() - 0.5) * 0.04;
      const countryGrowth = regionGrowth * countryGrowthVariation;

      data[country] = generateAllSegments(countryBase, countryGrowth, isVolume);
    }
  }

  return data;
}

seed = 42;
const valueData = generateData(false);
seed = 7777;
const volumeData = generateData(true);

const outDir = path.join(__dirname, 'public', 'data');
fs.writeFileSync(path.join(outDir, 'value.json'), JSON.stringify(valueData, null, 2));
fs.writeFileSync(path.join(outDir, 'volume.json'), JSON.stringify(volumeData, null, 2));

console.log('Generated value.json and volume.json successfully');
console.log('Value geographies:', Object.keys(valueData).length);
console.log('Segment types:', Object.keys(valueData['North America']));
console.log('Sample - North America, By Product Type:', JSON.stringify(valueData['North America']['By Product Type'], null, 2).slice(0, 500));
