import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Animated,
  PanResponder,
  Dimensions,
  StatusBar as RNStatusBar,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

// Pomodoro defaults (em segundos)
const DEFAULT_POMODORO = 25 * 60; // para produção
// const DEFAULT_POMODORO = 10; // descomente para teste rápido

export default function App() {
  const [firstTime, setFirstTime] = useState<boolean | null>(null);
  const [screen, setScreen] = useState<"welcome" | "home" | "pomodoro">("welcome");

  useEffect(() => {
    async function checkFirstOpen() {
      const opened = await AsyncStorage.getItem("alreadyOpened");
      if (!opened) {
        setFirstTime(true);
        await AsyncStorage.setItem("alreadyOpened", "true");
        setScreen("welcome");
      } else {
        setFirstTime(false);
        setScreen("home");
      }
    }
    checkFirstOpen();
  }, []);

  if (firstTime === null) return null;

  return screen === "welcome" ? (
    <WelcomeScreen onContinue={() => setScreen("home")} />
  ) : screen === "home" ? (
    <HomeScreen onStartPomodoro={() => setScreen("pomodoro")} />
  ) : (
    <PomodoroScreen onExit={() => setScreen("home")} />
  );
}

/* ================= WELCOME SCREEN ================= */
function WelcomeScreen({ onContinue }: { onContinue: () => void }) {
  return (
    <View style={styles.welcomeContainer}>
      <RNStatusBar barStyle="dark-content" />
      <View style={styles.logoRow}>
        <Image source={require("./assets/bear.png")} style={styles.bearWelcome} />
        <Text style={styles.logoText}>ARCAS</Text>
      </View>

      <Text style={styles.welcomeTitle}>Bem-vindo ao Arcas</Text>
      <Text style={styles.welcomeSubtitle}>
        Minimalista, memorável e focado — o urso te acompanha nas suas sessões.
      </Text>

      <TouchableOpacity
        style={styles.ctaButton}
        activeOpacity={0.85}
        onPress={onContinue}
      >
        <Text style={styles.ctaText}>Começar</Text>
      </TouchableOpacity>

      <StatusBar style="dark" />
    </View>
  );
}

/* ================= HOME SCREEN ================= */
function HomeScreen({ onStartPomodoro }: { onStartPomodoro: () => void }) {
  return (
    <View style={styles.homeContainer}>
      <RNStatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Image source={require("./assets/bear.png")} style={styles.bearHeader} />
        <Text style={styles.logoTextSmall}>ARCAS</Text>
      </View>

      <View style={styles.buttonsGroup}>
        <ActionButton
          Icon={<MaterialCommunityIcons name="calendar-edit" size={22} color="#fff" />}
          label="Fazer rotina nova"
          onPress={() => {
            // placeholder - futuramente abrir tela de criar rotina
            console.log("Criar rotina");
          }}
        />

        <ActionButton
          Icon={<Ionicons name="timer" size={22} color="#fff" />}
          label="Pomodoro"
          onPress={onStartPomodoro}
        />

        <ActionButton
          Icon={<FontAwesome5 name="book" size={20} color="#fff" />}
          label="Estude para a prova!"
          onPress={() => {
            // placeholder - futuramente abrir modo prova
            console.log("Estude para a prova");
          }}
        />
      </View>

      <View style={{ flex: 1 }} />
      <Text style={styles.footerHint}>Dica: na sessão Pomodoro use gestos — deslize pra baixo para pausar, pra cima para finalizar.</Text>
    </View>
  );
}

function ActionButton({
  Icon,
  label,
  onPress,
}: {
  Icon: React.ReactNode;
  label: string;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity style={styles.actionButton} activeOpacity={0.85} onPress={onPress}>
      <View style={styles.actionIconWrapper}>{Icon}</View>
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

/* ================= POMODORO SCREEN ================= */
function PomodoroScreen({ onExit }: { onExit: () => void }) {
  // timer
  const [secondsLeft, setSecondsLeft] = useState<number>(DEFAULT_POMODORO);
  const [running, setRunning] = useState<boolean>(true);
  const [message, setMessage] = useState<string>("Respire fundo. Vamos começar.");

  // breathing animation
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // breathing loop
    const breath = Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.04,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.96,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    );
    breath.start();
    return () => breath.stop();
  }, [scaleAnim]);

  useEffect(() => {
    let timer: number | undefined;
    if (running && secondsLeft > 0) {
      timer = setInterval(() => {
        setSecondsLeft((s) => s - 1);
      }, 1000) as any;
    }
    if (secondsLeft === 0) {
      setRunning(false);
      setMessage("Parabéns — ciclo concluído.");
      // breve micro-recompensa textual
      setTimeout(() => setMessage("Arcas: “O hábito cresce quando você não percebe.”"), 1200);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [running, secondsLeft]);

  // PanResponder for gestures: swipe down = pause/resume, swipe up = finish
  const panY = useRef(new Animated.Value(0)).current;
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => {
        // start responding only if vertical movement significant
        return Math.abs(gesture.dy) > 8;
      },
      onPanResponderMove: (_, gesture) => {
        panY.setValue(gesture.dy);
      },
      onPanResponderRelease: (_, gesture) => {
        const dy = gesture.dy;
        Animated.timing(panY, { toValue: 0, duration: 200, useNativeDriver: true }).start();
        if (dy > 50) {
          // swipe down => toggle pause
          setRunning((r) => !r);
          setMessage((prev) => (running ? "Pausado. Volte quando estiver pronto." : "Voltando ao foco."));
        } else if (dy < -60) {
          // swipe up => finish early
          setSecondsLeft(0);
        }
      },
    })
  ).current;

  // format mm:ss
  const mm = Math.floor(secondsLeft / 60)
    .toString()
    .padStart(2, "0");
  const ss = (secondsLeft % 60).toString().padStart(2, "0");

  return (
    <View style={styles.pomoContainer}>
      <RNStatusBar barStyle="dark-content" />
      <View style={styles.pomoTopRow}>
        <TouchableOpacity onPress={onExit} style={styles.iconExit}>
          <Ionicons name="chevron-back" size={24} color="#1C2A39" />
        </TouchableOpacity>
        <Text style={styles.pomoTitle}>Sessão de Foco</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.pomoCenter} {...panResponder.panHandlers}>
        <Animated.Image
          source={require("./assets/bear.png")}
          style={[
            styles.bearPomo,
            {
              transform: [{ scale: scaleAnim }],
            },
          ]}
          resizeMode="contain"
        />

        <View style={styles.timerWrap}>
          <Text style={styles.timerText}>{`${mm}:${ss}`}</Text>
        </View>

        <Text style={styles.pomoMessage}>{message}</Text>
        <Text style={styles.pomoGestureHint}>deslize ↓ para pausar • ↑ para finalizar</Text>
      </View>

      <View style={styles.pomoControls}>
        <TouchableOpacity
          style={styles.smallControl}
          onPress={() => {
            setRunning((r) => !r);
            setMessage((r) => (running ? "Pausado." : "Voltando ao foco."));
          }}
        >
          <Ionicons name={running ? "pause" : "play"} size={20} color="#fff" />
          <Text style={styles.smallControlText}>{running ? "Pausar" : "Retomar"}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.smallControl, { backgroundColor: "#1E2F40" }]}
          onPress={() => {
            setSecondsLeft(0);
          }}
        >
          <Ionicons name="stop" size={20} color="#fff" />
          <Text style={styles.smallControlText}>Finalizar</Text>
        </TouchableOpacity>
      </View>
      <StatusBar style="dark" />
    </View>
  );
}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  // global / palette (zen pastel)
  welcomeContainer: {
    flex: 1,
    backgroundColor: "#A7C7E7",
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  bearWelcome: {
    width: 120,
    height: 120,
  },
  logoText: {
    fontSize: 52,
    fontWeight: "900",
    color: "#1C2A39",
    letterSpacing: 4,
  },
  welcomeTitle: {
    fontSize: 28,
    color: "#1C2A39",
    fontWeight: "700",
    marginTop: 22,
  },
  welcomeSubtitle: {
    fontSize: 16,
    color: "#1C2A39",
    textAlign: "center",
    marginTop: 10,
    maxWidth: 300,
    opacity: 0.85,
  },
  ctaButton: {
    marginTop: 30,
    backgroundColor: "#1C2A39",
    paddingVertical: 14,
    paddingHorizontal: 34,
    borderRadius: 30,
    elevation: 4,
  },
  ctaText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },

  // home
  homeContainer: {
    flex: 1,
    backgroundColor: "#A7C7E7",
    paddingTop: 64,
    alignItems: "center",
    paddingHorizontal: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 28,
  },
  bearHeader: {
    width: 70,
    height: 70,
  },
  logoTextSmall: {
    fontSize: 36,
    fontWeight: "900",
    color: "#1C2A39",
    letterSpacing: 3,
  },
  buttonsGroup: {
    width: "100%",
    alignItems: "center",
    marginTop: 8,
  },
  actionButton: {
    width: "90%",
    backgroundColor: "#1C2A39",
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 14,
  },
  actionIconWrapper: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#274054",
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  footerHint: {
    color: "#1C2A39",
    opacity: 0.8,
    marginBottom: 18,
    fontSize: 12,
  },

  // pomodoro
  pomoContainer: {
    flex: 1,
    backgroundColor: "#A7C7E7",
    paddingTop: 34,
    alignItems: "center",
    paddingHorizontal: 16,
  },
  pomoTopRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 6,
  },
  iconExit: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  pomoTitle: {
    color: "#1C2A39",
    fontSize: 18,
    fontWeight: "800",
  },
  pomoCenter: {
    marginTop: 18,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  bearPomo: {
    width: 220,
    height: 220,
    marginBottom: 6,
  },
  timerWrap: {
    marginTop: 10,
    marginBottom: 6,
  },
  timerText: {
    fontSize: 56,
    fontWeight: "800",
    color: "#1C2A39",
    letterSpacing: 2,
  },
  pomoMessage: {
    color: "#1C2A39",
    fontSize: 14,
    marginTop: 8,
    opacity: 0.9,
  },
  pomoGestureHint: {
    fontSize: 11,
    color: "#1C2A39",
    marginTop: 10,
    opacity: 0.75,
  },
  pomoControls: {
    width: "100%",
    flexDirection: "row",
    gap: 12,
    justifyContent: "center",
    alignItems: "center",
    paddingBottom: 28,
  },
  smallControl: {
    backgroundColor: "#2D4159",
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 14,
    marginHorizontal: 8,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  smallControlText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
  },
});
