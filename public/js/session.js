function session({ballMastery = [], basic, advanced, mission, ballMasteryVideo, basicVideo, advancedVideo}) {
  const block = drills => {
    const items = Array.isArray(drills) ? drills : [drills];
    return items.flatMap(({description, point}) => {
      const paragraphs = description?.trim() ? [['', description]] : [];
      if (point?.trim()) paragraphs.push(['포인트', point.trim()]);
      return paragraphs;
    });
  };
  return [
    ['웜업', 10],
    ['볼 마스터리·코디네이션', 20, block(ballMastery), ballMasteryVideo],
    ['기본 기술 훈련', 30, block(basic), basicVideo],
    ['심화 및 응용', 30, block(advanced), advancedVideo],
    ['미니 게임', 25, [
      ['오늘의 과제', mission],
    ]],
    ['쿨다운', 5]
  ];
}
