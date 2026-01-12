// script.js
const socket = io();

// 화면 렌더링용 맵 데이터 (서버와 동일해야 함 - 표시용)
const MAP_INFO = [
    { name: "출발", type: "start", price: 0 },
    { name: "타이베이", type: "city", price: 5 },
    { name: "황금열쇠", type: "key", price: 0 },
    { name: "베이징", type: "city", price: 8 },
    { name: "마닐라", type: "city", price: 8 },
    { name: "제주도", type: "city", price: 20 },
    { name: "싱가포르", type: "city", price: 10 },
    { name: "황금열쇠", type: "key", price: 0 },
    { name: "카이로", type: "city", price: 10 },
    { name: "이스탄불", type: "city", price: 12 },
    { name: "무인도", type: "island", price: 0 },
    { name: "아테네", type: "city", price: 14 },
    { name: "황금열쇠", type: "key", price: 0 },
    { name: "코펜하겐", type: "city", price: 16 },
    { name: "스톡홀름", type: "city", price: 16 },
    { name: "콩코드", type: "city", price: 20 },
    { name: "취리히", type: "city", price: 18 },
    { name: "황금열쇠", type: "key", price: 0 },
    { name: "베를린", type: "city", price: 18 },
    { name: "몬트리올", type: "city", price: 20 },
    { name: "사회복지", type: "social", price: 0 },
    { name: "부에노스", type: "city", price: 22 },
    { name: "황금열쇠", type: "key", price: 0 },
    { name: "상파울루", type: "city", price: 24 },
    { name: "시드니", type: "city", price: 24 },
    { name: "부산", type: "city", price: 50 },
    { name: "하와이", type: "city", price: 26 },
    { name: "리스본", type: "city", price: 26 },
    { name: "퀸호", type: "city", price: 30 },
    { name: "마드리드", type: "city", price: 28 },
    { name: "우주여행", type: "space", price: 0 },
    { name: "도쿄", type: "city", price: 30 },
    { name: "콜롬비아", type: "city", price: 32 },
    { name: "파리", type: "city", price: 32 },
    { name: "로마", type: "city", price: 32 },
    { name: "황금열쇠", type: "key", price: 0 },
    { name: "런던", type: "city", price: 35 },
    { name: "뉴욕", type: "city", price: 35 },
    { name: "서울기금", type: "tax", price: 0 },
    { name: "서울", type: "city", price: 100 }
];

// 전역 상태
let myId = null;
let currentGameState = null;

// [1] UI 초기화
function initBoard() {
    const boardEl = document.getElementById('game-board-area');
    boardEl.innerHTML = "";
    MAP_INFO.forEach((data, i) => {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.onclick = () => onTileClick(i);

        // 클래스 부여
        if(['start','island','social','space'].includes(data.type)) cell.classList.add('corner');
        if(data.type === 'key') cell.classList.add('golden-key');
        if(data.type === 'start') cell.classList.add('start-cell');
        
        // Grid 배치
        if (i <= 10) cell.style.gridArea = `11 / ${11 - i} / 12 / ${12 - i}`;
        else if (i <= 19) cell.style.gridArea = `${21 - i} / 1 / ${22 - i} / 2`;
        else if (i <= 30) cell.style.gridArea = `1 / ${i - 19} / 2 / ${i - 18}`;
        else cell.style.gridArea = `${i - 29} / 11 / ${i - 28} / 12`;

        let priceTxt = data.price > 0 ? `₩${data.price}만` : "";
        if(data.type === 'space') priceTxt = `(탑승 20만)`;

        cell.innerHTML = `
            <div class="owner-bg" id="owner-bg-${i}"></div>
            <div class="color-bar"></div>
            <div class="cell-name">${data.name}</div>
            <div class="cell-price">${priceTxt}</div>
            <div class="token-container" id="tokens-${i}"></div>
        `;
        boardEl.appendChild(cell);
    });
}
initBoard();

// [2] 화면 전환 함수
function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
}

// [3] 버튼 이벤트 리스너
document.getElementById('btn-login').onclick = () => {
    const name = document.getElementById('login-id').value.trim();
    if(!name) return alert("닉네임을 입력하세요");
    socket.emit('login', name);
    document.getElementById('user-name-display').innerText = name;
    showScreen('lobby');
};

document.querySelectorAll('.btn-start').forEach(btn => {
    btn.onclick = () => {
        // 서버에게 게임 시작 요청
        socket.emit('startGame');
    };
});

const btnAction = document.getElementById('btn-action');
btnAction.onclick = () => {
    // 버튼 기능은 상황에 따라 다름 (주사위 or 구매)
    if(btnAction.innerText.includes("구매")) {
        socket.emit('buyCity');
    } else {
        socket.emit('rollDice');
    }
};

// 타일 클릭 (우주여행용)
function onTileClick(index) {
    // 내 턴이고, 우주여행 대기 상태일 때만
    if (!currentGameState) return;
    const me = currentGameState.players.find(p => p.id === socket.id);
    const isMyTurn = (currentGameState.players[currentGameState.currentIndex].id === socket.id);

    if (isMyTurn && me.isSpaceTravel) {
        if(MAP_INFO[index].type === 'space') return alert("우주여행 칸으로는 이동 불가");
        
        if(confirm(`${MAP_INFO[index].name}(으)로 이동하시겠습니까? (20만원)`)) {
            socket.emit('spaceMove', index);
        }
    }
}

// [4] SOCKET 수신 이벤트 (서버 -> 클라이언트)

socket.on('connect', () => {
    myId = socket.id;
    console.log("Connected:", myId);
});

socket.on('errorMsg', (msg) => alert(msg));
socket.on('sysMsg', (msg) => document.getElementById('game-message').innerText = msg);

// 대기실 업데이트
socket.on('lobbyUpdate', (players) => {
    const list = document.getElementById('user-name-display'); // 임시 위치
    // 대기실 UI가 단순해서 그냥 로그만 찍음 or 필요시 목록 표시 구현
    console.log("현재 접속자:", players);
});

// 게임 시작
socket.on('gameStarted', (state) => {
    currentGameState = state;
    showScreen('game');
    updateRender(state);
});

// 게임 리셋
socket.on('resetGame', () => {
    alert("게임이 종료되었습니다.");
    location.reload();
});

// 주사위 결과 (애니메이션용)
socket.on('diceRolled', (data) => {
    const msgEl = document.getElementById('game-message');
    let doubleTxt = data.isDouble ? " [더블!]" : "";
    msgEl.innerText = `${data.player} 주사위: ${data.d1}, ${data.d2} (합: ${data.total})${doubleTxt}`;
});

// 상태 업데이트 (가장 중요)
socket.on('stateUpdate', (state) => {
    currentGameState = state;
    updateRender(state);
});

// [5] 렌더링 함수
function updateRender(state) {
    const players = state.players;
    const currentPlayer = players[state.currentIndex];
    const isMyTurn = (currentPlayer.id === socket.id);
    const me = players.find(p => p.id === socket.id);

    // 1. 토큰 그리기
    document.querySelectorAll('.token').forEach(el => el.remove());
    players.forEach(p => {
        const container = document.getElementById(`tokens-${p.pos}`);
        if(container) {
            const tk = document.createElement('div');
            tk.className = 'token';
            tk.style.backgroundColor = p.color;
            container.appendChild(tk);
        }
    });

    // 2. 땅 주인 표시
    state.cityOwners.forEach((ownerIdx, idx) => {
        const bg = document.getElementById(`owner-bg-${idx}`);
        if(bg) {
            if (ownerIdx !== null && players[ownerIdx]) {
                bg.style.backgroundColor = players[ownerIdx].color;
            } else {
                bg.style.backgroundColor = 'transparent';
            }
        }
    });

    // 3. 상태창 표시
    const statusBox = document.getElementById('player-status-box');
    statusBox.innerHTML = "";
    players.forEach((p, i) => {
        const d = document.createElement('div');
        const isTurn = (i === state.currentIndex);
        d.className = `p-stat ${isTurn ? 'current-turn' : ''}`;
        let extra = "";
        if(p.jail > 0) extra = " (무인도)";
        if(p.isSpaceTravel) extra = " (우주)";
        
        d.innerHTML = `<span style="color:${p.color}">●</span> ${p.name}${extra}<br>₩${p.money}만`;
        statusBox.appendChild(d);
    });

    // 4. 버튼 상태 관리
    btnAction.disabled = !isMyTurn;
    btnAction.style.backgroundColor = isMyTurn ? currentPlayer.color : '#95a5a6';

    if (isMyTurn) {
        if (state.waitingForSpaceMove) {
            btnAction.innerText = "이동 지역 클릭!";
            btnAction.disabled = true; 
            toggleSpaceMode(true);
        } else {
            toggleSpaceMode(false);
            // 현재 위치가 빈 도시라면 '구매' 버튼으로 변경
            const currentCell = MAP_INFO[currentPlayer.pos];
            if (currentCell.type === 'city' && state.cityOwners[currentPlayer.pos] === null && currentPlayer.money >= currentCell.price) {
                btnAction.innerText = "땅 구매";
                // 구매 안 하고 턴 넘기는 기능은 없어서 구매를 강제하거나, 주사위 버튼이 자동으로 턴종료 역할을 해야 함.
                // 여기선 편의상: '주사위' 버튼을 누르면 턴을 넘기도록 로직을 추가해야 하나, 
                // 위 server.js 로직상 자동 턴 넘김이 있으므로 '구매'만 별도로 처리.
            } else {
                btnAction.innerText = "🎲 주사위";
            }
        }
    } else {
        btnAction.innerText = `${currentPlayer.name} 턴`;
        toggleSpaceMode(false);
    }
}

function toggleSpaceMode(on) {
    document.querySelectorAll('.cell').forEach((el, i) => {
        el.classList.remove('selectable', 'disabled-target');
        if(on) {
            if(MAP_INFO[i].type === 'space') el.classList.add('disabled-target');
            else el.classList.add('selectable');
        }
    });
}