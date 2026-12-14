package com.gfl.api.service;

import com.gfl.api.dto.QuizQuestionDTO;
import com.gfl.api.model.Gender;
import com.gfl.api.model.Sport;
import com.gfl.api.model.Team;
import com.gfl.api.repository.TeamRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Service
@Slf4j
@RequiredArgsConstructor
public class QuizService {

    private final TeamRepository TeamRepository;

    public List<QuizQuestionDTO> generateQuiz(String mode, String difficulty, int count) {
        return generateQuiz(mode, difficulty, count, Sport.FOOTBALL, Gender.MEN);
    }

    public List<QuizQuestionDTO> generateQuiz(String mode, String difficulty, int count, Sport sport, Gender gender) {
        Sport safeSport = sport != null ? sport : Sport.FOOTBALL;
        Gender safeGender = gender != null ? gender : Gender.MEN;
        log.info("Generating quiz: mode={}, difficulty={}, count={}, sport={}, gender={}",
                mode, difficulty, count, safeSport, safeGender);

        List<Team> selectedLogos;
        List<String> leagues = getLeaguesByDifficulty(difficulty, safeSport);

        if (leagues.isEmpty()) {
            selectedLogos = TeamRepository.findRandomTeams(safeSport.name(), safeGender.name(), count);
        } else {
            selectedLogos = TeamRepository.findRandomTeamsByLeagues(safeSport.name(), safeGender.name(), leagues, count);
        }

        List<QuizQuestionDTO> questions = new ArrayList<>();
        int i = 0;
        for (Team logo : selectedLogos) {
            questions.add(createQuestion(logo, mode, difficulty, i++, safeSport, safeGender));
        }

        return questions;
    }

    private List<String> getLeaguesByDifficulty(String difficulty, Sport sport) {
        if (sport == Sport.VOLLEYBALL) {
            if ("easy".equalsIgnoreCase(difficulty)) {
                return List.of("VOLLEY LEAGUE");
            } else if ("medium".equalsIgnoreCase(difficulty)) {
                return List.of("VOLLEY LEAGUE", "PRE LEAGUE", "Α2 ΕΘΝΙΚΗ");
            }
            return Collections.emptyList();
        }
        if ("easy".equalsIgnoreCase(difficulty)) {
            return List.of("SUPERLEAGUE", "SUPERLEAGUE 2");
        } else if ("medium".equalsIgnoreCase(difficulty)) {
            return List.of("SUPERLEAGUE", "SUPERLEAGUE 2", "Γ ΕΘΝΙΚΗ");
        }
        return Collections.emptyList(); // Hard or mixed means all leagues
    }

    private QuizQuestionDTO createQuestion(Team logo, String mode, String difficultySetting, int index, Sport sport, Gender gender) {
        String actualDifficulty = determineQuestionDifficulty(difficultySetting);
        int points = getPointsForDifficulty(actualDifficulty);

        boolean isTeamQuestion = "guess-team".equalsIgnoreCase(mode) ||
                ("mixed".equalsIgnoreCase(mode) && Math.random() > 0.5);

        String correctAnswer;
        List<String> options;

        if (isTeamQuestion) {
            correctAnswer = logo.getPrimaryLogo().getName();
            options = generateTeamOptions(logo, actualDifficulty, sport, gender);
        } else {
            correctAnswer = logo.getLeague() != null ? logo.getLeague().getName() : "Unknown";
            options = generateLeagueOptions(logo, sport);
        }

        List<String> shuffledOptions = new ArrayList<>(options);
        Collections.shuffle(shuffledOptions);

        return QuizQuestionDTO.builder()
                .id("question-" + index)
                .logoPath(logo.getPrimaryLogo().getName())
                .correctAnswer(correctAnswer)
                .options(shuffledOptions)
                .difficulty(actualDifficulty)
                .points(points)
                .build();
    }

    private String determineQuestionDifficulty(String difficultySetting) {
        if ("mixed".equalsIgnoreCase(difficultySetting)) {
            double rand = Math.random();
            if (rand < 0.4)
                return "easy";
            if (rand < 0.8)
                return "medium";
            return "hard";
        }
        return difficultySetting.toLowerCase();
    }

    private int getPointsForDifficulty(String difficulty) {
        switch (difficulty.toLowerCase()) {
            case "easy":
                return 10;
            case "medium":
                return 20;
            case "hard":
                return 30;
            default:
                return 15;
        }
    }

    private List<String> generateTeamOptions(Team correctLogo, String difficulty, Sport sport, Gender gender) {
        List<String> options = new ArrayList<>();
        options.add(correctLogo.getPrimaryLogo().getName());

        List<String> leagues = getLeaguesByDifficulty(difficulty, sport);
        List<Team> randomOtherLogos;

        // Fetch enough random logos to ensure we get 3 distinct other names
        if (leagues.isEmpty()) {
            randomOtherLogos = TeamRepository.findRandomTeams(sport.name(), gender.name(), 10);
        } else {
            randomOtherLogos = TeamRepository.findRandomTeamsByLeagues(sport.name(), gender.name(), leagues, 10);
        }

        for (Team other : randomOtherLogos) {
            if (!other.getId().equals(correctLogo.getId()) && !options.contains(other.getName())) {
                options.add(other.getName());
            }
            if (options.size() == 4)
                break;
        }

        // Just in case we didn't find enough
        while (options.size() < 4) {
            options.add("Team " + Math.random());
        }

        return options;
    }

    private List<String> generateLeagueOptions(Team correctLogo, Sport sport) {
        List<String> options = new ArrayList<>();
        String currentLeague = correctLogo.getLeague() != null ? correctLogo.getLeague().getName() : "Unknown";
        options.add(currentLeague);

        List<String> allLeagues = sport == Sport.VOLLEYBALL
                ? List.of("VOLLEY LEAGUE", "PRE LEAGUE", "Α2 ΕΘΝΙΚΗ", "Β ΕΘΝΙΚΗ")
                : List.of(
                        "SUPERLEAGUE", "SUPERLEAGUE 2", "Γ ΕΘΝΙΚΗ",
                        "ΕΠΣ ΑΘΗΝΩΝ", "ΕΠΣ ΠΕΙΡΑΙΑ", "ΕΠΣ ΜΑΚΕΔΟΝΙΑΣ", "ΕΠΣ ΗΡΑΚΛΕΙΟΥ",
                        "ΕΠΣ ΑΧΑΪΑΣ", "ΕΠΣ ΛΑΡΙΣΑΣ", "ΕΠΣ ΧΑΝΙΩΝ");

        List<String> shuffledLeagues = new ArrayList<>(allLeagues);
        Collections.shuffle(shuffledLeagues);

        for (String otherLeague : shuffledLeagues) {
            if (!otherLeague.equals(currentLeague) && !options.contains(otherLeague)) {
                options.add(otherLeague);
            }
            if (options.size() == 4)
                break;
        }

        while (options.size() < 4) {
            options.add("League " + Math.random());
        }

        return options;
    }
}
