// 비공개 월에서도 인원 표기가 있는 설명과 같은 위치의 영상만 공개합니다.
function collectDrills(months, includePrivateDates = false) {
  const items = [];
  for (const month of months) {
    month.weeks.forEach((week, weekIndex) => {
      for (const field of ['ballMastery', 'basic', 'advanced']) {
        const videos = [week[field + 'Video'] ?? []].flat();
        [week[field] ?? []].flat().forEach(({description}, index) => {
          const marker = /(?<!\d)([2-5])\s*인\s*1\s*조/;
          const match = description?.match(marker);
          if (!match) return;
          const text = description.replace(marker, '').replace(/,\s*\)/g, ')')
            .replace(/\(\s*\)/g, '').trim();
          const item = {size:Number(match[1]), text, video:videos[index]?.trim() || ''};
          if (month.isPublic === true || includePrivateDates) {
            item.date = month.date;
            item.week = weekIndex;
          }
          items.push(item);
        });
      }
    });
  }
  return items;
}

if (typeof module !== 'undefined') module.exports = collectDrills;
