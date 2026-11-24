// The style quiz's steps, one screen at a time - the same for a new user's
// quiz (app/style-quiz.jsx) and its retake on Style Preferences
// (account/style.jsx). The logic is useStyleQuiz (shared with the web).
// A retake (quiz.retake) has a Skip on every step, which keeps the saved
// answer. `edges`: the Screen's safe-area edges. `pageTitle` / `onBack`:
// the retake's panel page title and back arrow (ui/Screen). `children` go under the
// step (the new user's Log out).

import { StyleSheet, Text, View } from "react-native";

import { layeringQuestion } from "@core/constants/pairingQuestions.js";
import {
  colourLevelQuestion,
  coloursQuestion,
  genderQuestionOptions,
  patternLevels,
  patternQuestion,
  seasonalityQuestion,
  smartCasualAnswers,
  smartCasualQuestion,
  temperatureQuestion,
  trendsQuestion,
  weeklyQuestion,
} from "@core/constants/styleQuizOptions.js";

import { scaleRun, space, type } from "../../theme/soft";
import { ChoiceCard, Message, Screen } from "../ui";
import { ColoursStep } from "./ColoursStep";
import { PairingStep } from "./PairingStep";
import { PointScale } from "./PointScale";
import { QuizActions } from "./QuizActions";
import { SubtitleWithSkip } from "./SubtitleWithSkip";
import { WeeklyStep } from "./WeeklyStep";

// The pattern slider's points, one per saved pattern level.
const PATTERN_POINTS = patternLevels.map((_, index) => index + 1);

const STEP_TITLES = {
  // The single questions have no page title: the question sits with its
  // answers in the middle of the screen.
  gender: {},
  temperature: {},
  colourLevel: {},
  pattern: {},
  smartCasual: {},
  seasonality: {},
  trends: {},
  // The optional steps show their subtitle themselves, on one line with
  // Skip (SubtitleWithSkip).
  colours: { title: coloursQuestion.title },
  pairing: { title: layeringQuestion.title },
  weekly: { title: weeklyQuestion.title },
};

// A retake's Skip under a centred question; nothing on the first quiz.
const RetakeSkip = ({ quiz, onSkip }) =>
  quiz.retake ? <SubtitleWithSkip onSkip={quiz.saving ? undefined : onSkip} /> : null;

export const StyleQuizSteps = ({ quiz, edges, pageTitle, onBack, children }) => {
  const { title, subtitle } = STEP_TITLES[quiz.step];

  return (
    <Screen
      key={quiz.step}
      pageTitle={pageTitle}
      onBack={onBack}
      title={title}
      subtitle={subtitle}
      edges={edges}
    >
      {quiz.step === "gender" && (
        <>
          <View style={styles.questionSpace}>
            <Text style={styles.centredQuestion}>How do you prefer to dress?</Text>
            <RetakeSkip quiz={quiz} onSkip={quiz.skipGender} />
          </View>
          <View style={styles.centredAnswers}>
            {genderQuestionOptions.map((option) => (
              <ChoiceCard
                key={option.value}
                label={option.label}
                selected={quiz.gender === option.value}
                onPress={() => quiz.chooseGender(option.value)}
              />
            ))}
          </View>
          <View style={styles.questionSpace} />
          <QuizActions
            onNext={quiz.goToNextStep}
            nextDisabled={!quiz.gender}
          />
        </>
      )}

      {quiz.step === "temperature" && (
        <>
          <View style={styles.questionSpace}>
            <Text style={styles.centredQuestion}>{temperatureQuestion.title}</Text>
            <RetakeSkip quiz={quiz} onSkip={quiz.skipTemperature} />
          </View>
          <PointScale
            question={temperatureQuestion}
            smooth
            value={quiz.temperature}
            onChange={quiz.setTemperature}
          />
          <View style={styles.questionSpace} />
          <QuizActions onBack={quiz.goBack} onNext={quiz.goToNextStep} />
        </>
      )}

      {quiz.step === "colourLevel" && (
        <>
          <View style={styles.questionSpace}>
            <Text style={styles.centredQuestion}>{colourLevelQuestion.title}</Text>
            <RetakeSkip quiz={quiz} onSkip={quiz.skipColourLevel} />
          </View>
          <PointScale
            question={colourLevelQuestion}
            smooth
            run={scaleRun}
            value={quiz.colourLevel}
            onChange={quiz.setColourLevel}
          />
          <View style={styles.questionSpace} />
          <QuizActions onBack={quiz.goBack} onNext={quiz.goToNextStep} />
        </>
      )}

      {quiz.step === "pattern" && (
        <>
          <View style={styles.questionSpace}>
            <Text style={styles.centredQuestion}>{patternQuestion.title}</Text>
            <RetakeSkip quiz={quiz} onSkip={quiz.skipPattern} />
          </View>
          <PointScale
            question={patternQuestion}
            smooth
            run={scaleRun}
            points={PATTERN_POINTS}
            value={quiz.patternPoint}
            onChange={quiz.choosePatternPoint}
          />
          <View style={styles.questionSpace} />
          <QuizActions onBack={quiz.goBack} onNext={quiz.goToNextStep} />
        </>
      )}

      {quiz.step === "smartCasual" && (
        <>
          <View style={styles.questionSpace}>
            <Text style={styles.centredQuestion}>{smartCasualQuestion.title}</Text>
            <RetakeSkip quiz={quiz} onSkip={quiz.skipSmartCasual} />
          </View>
          <View style={styles.centredAnswers}>
            {smartCasualAnswers.map((answer) => (
              <ChoiceCard
                key={answer.value}
                label={answer.label}
                selected={quiz.smartCasual === answer.value}
                onPress={() => quiz.chooseSmartCasual(answer.value)}
              />
            ))}
          </View>
          <View style={styles.questionSpace} />
          <QuizActions
            onBack={quiz.goBack}
            onNext={quiz.goToNextStep}
            nextDisabled={!quiz.smartCasual}
          />
        </>
      )}

      {quiz.step === "colours" && <ColoursStep quiz={quiz} />}

      {quiz.step === "pairing" && <PairingStep quiz={quiz} />}

      {quiz.step === "weekly" && <WeeklyStep quiz={quiz} />}

      {quiz.step === "seasonality" && (
        <>
          <View style={styles.questionSpace}>
            <Text style={styles.centredQuestion}>{seasonalityQuestion.title}</Text>
            <Text style={styles.centredHint}>{seasonalityQuestion.hint}</Text>
            <RetakeSkip quiz={quiz} onSkip={quiz.skipSeasonality} />
          </View>
          <PointScale
            question={seasonalityQuestion}
            smooth
            run={scaleRun}
            value={quiz.seasonality}
            onChange={quiz.setSeasonality}
          />
          <View style={styles.questionSpace} />
          <QuizActions onBack={quiz.goBack} onNext={quiz.goToNextStep} />
        </>
      )}

      {quiz.step === "trends" && (
        <>
          <View style={styles.questionSpace}>
            <Text style={styles.centredQuestion}>{trendsQuestion.title}</Text>
            <SubtitleWithSkip onSkip={quiz.saving ? undefined : quiz.skipTrends} />
          </View>
          <PointScale
            question={trendsQuestion}
            smooth
            run={scaleRun}
            value={quiz.trends}
            onChange={quiz.setTrends}
          />
          <View style={styles.questionSpace} />
          <QuizActions
            onBack={quiz.goBack}
            onNext={quiz.finish}
            nextLabel="Finish"
            disabled={quiz.saving}
            loading={quiz.saving}
          />
        </>
      )}

      <Message text={quiz.error} />
      {children}
    </Screen>
  );
};

const styles = StyleSheet.create({
  // The single questions: the answers stay in the middle,
  // with equal space above and below; the question sits in the middle of the space
  // above.
  questionSpace: {
    flex: 1,
    justifyContent: "center",
  },
  centredAnswers: {
    gap: space.sm,
  },
  // Under a centred question, like Screen's subtitle.
  centredHint: {
    marginTop: space.xs,
    ...type.body,
    textAlign: "center",
  },
  // Matches Screen's title, centred.
  centredQuestion: {
    ...type.screenTitle,
    textAlign: "center",
  },
});
