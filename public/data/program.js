// 주차별 순서: 제목, 기본기, 심화 및 응용, 미니 게임 과제, 참고 영상 (각 최대 3개, basicVideo: 기본기, advancedVideo: 심화 및 응용)
const months = [
  {
    "date": "2027-01",
    "theme": "드리블 트레이닝",
    "goal": "발 안쪽과 바깥쪽으로 공을 다루고, 발바닥으로 당겨 방향을 바꿉니다.",
    "weeks": [
      [
        "볼터치 기본기 및 스텝 기초",
        {
          "description": "사다리 코디네이션 + 스텝 및 반응 훈련",
          "point": ""
        },
        {
          "description": "",
          "point": ""
        },
        "양발을 번갈아 쓰고 공을 발 가까이에 두세요.",
        {
          "basicVideo": ["https://www.instagram.com/reels/DPSjUC7AfUj/", "https://www.instagram.com/reels/Dd1IRMNzGI9/", ""],
          "advancedVideo": ["", "", ""]
        }
      ],
      [
        "인아웃 드리블",
        {
          "description": "",
          "point": ""
        },
        {
          "description": "",
          "point": ""
        },
        "한 발의 안쪽과 바깥쪽을 이어서 써보세요.",
        {
          "basicVideo": ["", "", ""],
          "advancedVideo": ["", "", ""]
        }
      ],
      [
        "V컷 드리블",
        {
          "description": "",
          "point": ""
        },
        {
          "description": "",
          "point": ""
        },
        "앞이 막히면 공을 당겨 방향을 바꿔보세요.",
        {
          "basicVideo": ["", "", ""],
          "advancedVideo": ["", "", ""]
        }
      ],
      [
        "팬텀 드리블",
        {
          "description": "",
          "point": ""
        },
        {
          "description": "",
          "point": ""
        },
        "한 발로 끌고 다른 발로 밀어보세요.",
        {
          "basicVideo": ["", "", ""],
          "advancedVideo": ["", "", ""]
        }
      ],
      [
        "드리블 심화",
        {
          "description": "",
          "point": ""
        },
        {
          "description": "",
          "point": ""
        },
        "상대가 막은 쪽을 보고 배운 동작 하나로 빠져나가세요.",
        {
          "basicVideo": ["", "", ""],
          "advancedVideo": ["", "", ""]
        }
      ]
    ]
  },
  {
    "date": "2027-02",
    "theme": "패스 & 컨트롤",
    "goal": "정확하게 패스하고 안정적으로 공을 받아 다음 플레이로 자연스럽게 연결합니다.",
    "weeks": [
      [
        "발바닥 이동 컨트롤",
        {
          "description": "1. 공을 잡고 인사이드 패스\n2. 공을 옆으로 밀고 인사이드 패스\n3. 공을 앞으로 밀고 인사이드 패스\n4. 공을 뒤로 당기고 인사이드 패스\n5. 공을 옆으로 발바닥으로 굴리고 패스\n6. 논스톱 인사이드 패스",
          "point": "공 받을때 발바닥으로 컨트롤하기"
        },
        {
          "description": "",
          "point": ""
        },
        "첫 터치를 빈 공간 쪽으로 보내세요.",
        {
          "basicVideo": ["https://www.instagram.com/reels/DPv0prlkn7V/", "", ""],
          "advancedVideo": ["", "", ""]
        }
      ],
      [
        "인사이드, 아웃사이드 컨트롤",
        {
          "description": "",
          "point": ""
        },
        {
          "description": "1. 폴대 사이로 아웃사이드 이동컨트롤 후 패스\n2. 뒤로 가서 인사이드 이동컨트롤 후 패스\n3. 마지막 도착 시 앞으로 나와 반복하기",
          "point": "이동컨트롤 시 디딤발보다 앞에서 컨트롤 해야하며, 몸이 같이 이동하고 발목 고정하기"
        },
        "공을 발바닥으로 옮겨 패스할 길을 만드세요.",
        {
          "basicVideo": ["", "", ""],
          "advancedVideo": ["https://www.instagram.com/reels/DVkVzUigYPJ/", "", ""]
        }
      ],
      [
        "패스 & 무브",
        {
          "description": "1.패스 후 접근하여 논스톱 패스 한번\n2.사이드 스텝 후 논스톱 패스 한번 하고 뒤로 무르기\n3.몸을 열어서 반대편 사람에게 논스톱 패스",
          "point": "계속 움직이는 훈련이라 패스 자세가 무너지지 않는게 중요."
        },
        {
          "description": "",
          "point": ""
        },
        "받기 전에 어깨 너머를 확인하세요.",
        {
          "basicVideo": ["https://www.instagram.com/reels/DN2TCEcQqiG/", "", ""],
          "advancedVideo": ["", "", ""]
        }
      ],
      [
        "로빙 패스 & 공중볼 컨트롤",
        {
          "description": "로빙 패스",
          "point": ""
        },
        {
          "description": "",
          "point": ""
        },
        "튀어 오는 공은 먼저 발 가까이 멈춰보세요.",
        {
          "basicVideo": ["https://www.instagram.com/reels/DX9AHgiJPQl/", "", ""],
          "advancedVideo": ["", "", ""]
        }
      ]
    ]
  }
];

function session([title, basic, advanced, mission, videos = {}]) {
  const block = ({description, point}) => {
    const paragraphs = description?.trim() ? [['', description]] : [];
    if (point?.trim()) paragraphs.push(['포인트', point.trim()]);
    return paragraphs;
  };
  return [
    ['웜업', 10],
    ['기본기 훈련', 40, block(basic), videos.basicVideo],
    ['심화 및 응용', 40, block(advanced), videos.advancedVideo],
    ['미니 게임', 25, [
      ['오늘의 과제', mission],
    ]],
    ['쿨다운', 5]
  ];
}
