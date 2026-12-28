# futsal-training
풋살 주차별 훈련 프로그램

## 훈련 일정 관리

`public/index.html`을 브라우저로 열어 확인합니다. `public/data/program.js`의 months 배열에 월별 일정을 시간순으로 넣습니다. date는 공유 링크에 쓰이는 연월(YYYY-MM)입니다. weeks의 순서가 주차 번호가 되므로 이미 공유한 주차의 순서를 유지하세요.

2027년 1~2월 매주 일요일 총 9회, 회당 3~8명이 참여하는 입문 과정입니다. 각 주차는 아래처럼 항목 이름으로 구분합니다. 주차 안에서 항목의 순서는 자유롭게 바꿀 수 있습니다.

```js
{
  "title": "인아웃 드리블",
  "ballMastery": [
    { "description": "양발로 번갈아 공을 터치합니다.", "point": "공을 발 가까이에 두세요." }
  ],
  "basic": [
    { "description": "기본기 1", "point": "첫 번째 포인트" },
    { "description": "기본기 2", "point": "" }
  ],
  "advanced": [
    { "description": "심화 훈련", "point": "" }
  ],
  "mission": "미니 게임 과제",
  "ballMasteryVideo": ["", "", ""],
  "basicVideo": ["", "", ""],
  "advancedVideo": ["", "", ""]
}
```

볼 마스터리·코디네이션은 `ballMastery`, 기본 기술 훈련은 `basic`, 심화 및 응용은 `advanced` 배열에 추가합니다. `point`를 생략하거나 비워두면 포인트 레이블도 숨겨집니다. 설명과 포인트가 모두 비어 있는 항목은 표시되지 않습니다.

각 주차의 `ballMasteryVideo`(볼 마스터리·코디네이션), `basicVideo`(기본 기술 훈련), `advancedVideo`(심화 및 응용)에 각각 영상 주소를 최대 3개까지 입력합니다. 예를 들어 `"basicVideo": ["https://example.com/1", "https://example.com/2", ""]`처럼 작성합니다. 빈칸은 건너뛰고 유효한 HTTP(S) 주소를 앞에서부터 최대 3개까지 표시합니다.

공통 훈련과 시간은 session 함수에서 수정합니다. 웜업 10분, 볼 마스터리·코디네이션 20분, 기본 기술 훈련 30분, 심화 및 응용 30분, 미니 게임 25분, 쿨다운 5분으로 총 120분입니다. 휴식과 교대는 각 구간에 포함됩니다.

웜업과 쿨다운처럼 상세 설명이 없는 항목은 제목과 시간만 표시합니다.

이전 연간 일정 52회는 `backups/v1.0.0/program.js`에 보관했습니다. 해당 파일을 `public/data/program.js`로 복사하면 이전 일정을 복원할 수 있습니다.

GitHub Pages 배포 대상은 public 폴더입니다. 상단의 밴드 바로가기는 팀 밴드를 새 탭에서 엽니다. 주차별 링크는 원하는 주차를 선택한 뒤 주소창에서 복사하세요.
