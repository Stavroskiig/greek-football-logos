package com.gfl.api.controller;

import com.gfl.api.model.Gender;
import com.gfl.api.model.League;
import com.gfl.api.model.Sport;
import com.gfl.api.repository.LeagueRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/leagues")
@RequiredArgsConstructor
public class LeagueController {

    private final LeagueRepository leagueRepository;

    @GetMapping
    public ResponseEntity<List<League>> getAllLeagues(
            @RequestParam(required = false) Sport sport,
            @RequestParam(required = false) Gender gender) {
        if (sport != null && gender != null) {
            return ResponseEntity.ok(leagueRepository.findBySportAndGender(sport, gender));
        }
        if (sport != null) {
            return ResponseEntity.ok(leagueRepository.findBySport(sport));
        }
        return ResponseEntity.ok(leagueRepository.findAll());
    }

    @PostMapping
    public ResponseEntity<League> createLeague(@RequestBody League league) {
        if (league.getSport() == null) {
            league.setSport(Sport.FOOTBALL);
        }
        if (league.getGender() == null) {
            league.setGender(Gender.MEN);
        }
        return ResponseEntity.ok(leagueRepository.save(league));
    }
}
