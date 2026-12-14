package com.gfl.api.service;

import com.gfl.api.dto.LogoSyncDTO;
import com.gfl.api.model.Gender;
import com.gfl.api.model.League;
import com.gfl.api.model.Sport;
import com.gfl.api.model.Team;
import com.gfl.api.model.TeamLogo;
import com.gfl.api.repository.LeagueRepository;
import com.gfl.api.repository.TeamRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class TeamService {

    private final TeamRepository teamRepository;
    private final LeagueRepository leagueRepository;

    public Page<Team> getTeams(Sport sport, Gender gender, String leagueId, String search, Pageable pageable) {
        Specification<Team> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (sport != null) {
                predicates.add(cb.equal(root.get("sport"), sport));
            }
            if (gender != null) {
                predicates.add(cb.equal(root.get("gender"), gender));
            }
            if (leagueId != null && !leagueId.isEmpty()) {
                predicates.add(cb.equal(root.get("league").get("id"), leagueId));
            }
            if (search != null && !search.isEmpty()) {
                predicates.add(cb.like(cb.lower(root.get("name")), "%" + search.toLowerCase() + "%"));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
        return teamRepository.findAll(spec, pageable);
    }

    public Page<Team> getAllTeams(Pageable pageable) {
        return teamRepository.findAll(pageable);
    }

    public Page<Team> getTeamsByLeague(String leagueId, Pageable pageable) {
        return teamRepository.findByLeagueId(leagueId, pageable);
    }

    public Page<Team> searchTeamsByName(String name, Pageable pageable) {
        return teamRepository.findByNameContainingIgnoreCase(name, pageable);
    }

    public Page<Team> searchTeamsByLeagueAndName(String leagueId, String name, Pageable pageable) {
        return teamRepository.findByLeagueIdAndNameContainingIgnoreCase(leagueId, name, pageable);
    }

    public Page<Team> getTeamsByIds(List<String> ids, Pageable pageable) {
        return teamRepository.findByIdIn(ids, pageable);
    }

    public Page<Team> searchTeamsByIdsAndName(List<String> ids, String name, Pageable pageable) {
        return teamRepository.findByIdInAndNameContainingIgnoreCase(ids, name, pageable);
    }

    public Team saveTeam(Team team) {
        return teamRepository.save(team);
    }

    public Team updateTeamLeague(String teamId, String leagueId) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> new RuntimeException("Team not found"));
        League league = leagueRepository.findById(leagueId)
                .orElseThrow(() -> new RuntimeException("League not found"));
        team.setLeague(league);
        return teamRepository.save(team);
    }

    public Team updateTeam(String teamId, Team updatedTeam) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> new RuntimeException("Team not found"));
        
        team.setName(updatedTeam.getName());
        team.setShortName(updatedTeam.getShortName());
        team.setFounded(updatedTeam.getFounded());
        team.setHistory(updatedTeam.getHistory());
        team.setWebsite(updatedTeam.getWebsite());
        
        team.setStadium(updatedTeam.getStadium());
        team.setColors(updatedTeam.getColors());
        team.setAchievements(updatedTeam.getAchievements());
        team.setSocialMedia(updatedTeam.getSocialMedia());
        
        return teamRepository.save(team);
    }

    public Team addHistoricalLogo(String teamId, TeamLogo logo) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> new RuntimeException("Team not found"));
        
        logo.setId(teamId + "-hist-" + java.util.UUID.randomUUID().toString().substring(0, 8));
        logo.setTeam(team);
        logo.setName(team.getName());
        
        if (team.getHistoricalLogos() == null) {
            team.setHistoricalLogos(new java.util.ArrayList<>());
        }
        team.getHistoricalLogos().add(logo);
        return teamRepository.save(team);
    }

    public Team updateHistoricalLogo(String teamId, String logoId, TeamLogo updatedLogo) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> new RuntimeException("Team not found"));
        
        if (team.getHistoricalLogos() != null) {
            for (TeamLogo logo : team.getHistoricalLogos()) {
                if (logo.getId().equals(logoId)) {
                    logo.setPath(updatedLogo.getPath());
                    logo.setStartYear(updatedLogo.getStartYear());
                    logo.setEndYear(updatedLogo.getEndYear());
                    break;
                }
            }
        }
        return teamRepository.save(team);
    }

    public Team deleteHistoricalLogo(String teamId, String logoId) {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> new RuntimeException("Team not found"));
        
        if (team.getHistoricalLogos() != null) {
            team.getHistoricalLogos().removeIf(logo -> logo.getId().equals(logoId));
        }
        return teamRepository.save(team);
    }

    public void deleteTeam(String id) {
        teamRepository.deleteById(id);
    }

    @org.springframework.transaction.annotation.Transactional
    public int importMissingTeams(List<LogoSyncDTO> rawLogos) {
        // Snapshot before importing so all logo entries for a new team are included.
        return syncTeamsFromManifest(rawLogos, teamRepository.findAllTeamIds());
    }

    public int syncTeamsFromManifest(List<LogoSyncDTO> rawLogos) {
        return syncTeamsFromManifest(rawLogos, Set.of());
    }

    private int syncTeamsFromManifest(List<LogoSyncDTO> rawLogos, Set<String> existingIds) {
        int addedCount = 0;
        try {
            for (LogoSyncDTO rawLogo : rawLogos) {
                String name = rawLogo.getName();
                Sport sport = rawLogo.getSport() != null ? rawLogo.getSport() : Sport.FOOTBALL;
                Gender gender = rawLogo.getGender() != null ? rawLogo.getGender() : Gender.MEN;
                boolean isDefaultMenFootball = (sport == Sport.FOOTBALL && gender == Gender.MEN);
                String categorySuffix = isDefaultMenFootball ? "" : "-" + sport.name().toLowerCase() + "-" + gender.name().toLowerCase();

                String id = generateId(name) + categorySuffix;
                if (existingIds.contains(id)) {
                    continue;
                }

                String rawLeagueName = rawLogo.getLeague();
                String lId = "other" + categorySuffix;
                String lName = "Other";
                if (rawLeagueName != null && !rawLeagueName.isEmpty() && !rawLeagueName.equalsIgnoreCase("Other")
                        && !rawLeagueName.equalsIgnoreCase("No League")) {
                    lId = generateConsistentId(rawLeagueName) + categorySuffix;
                    lName = rawLeagueName;
                }

                final String finalLeagueId = lId;
                final String finalLeagueName = lName;
                final Sport finalSport = sport;
                final Gender finalGender = gender;
                League league = leagueRepository.findById(finalLeagueId).orElseGet(() -> {
                    League newLeague = new League(finalLeagueId, finalLeagueName, 0);
                    newLeague.setSport(finalSport);
                    newLeague.setGender(finalGender);
                    return leagueRepository.save(newLeague);
                });

                Team team = teamRepository.findById(id).orElse(null);
                boolean isNewTeam = false;

                if (team == null) {
                    team = new Team();
                    team.setId(id);
                    team.setName(name);
                    team.setLeague(league);
                    team.setSport(sport);
                    team.setGender(gender);
                    isNewTeam = true;
                }

                boolean isCurrent = rawLogo.getIsCurrent() != null ? rawLogo.getIsCurrent() : true;

                if (isCurrent) {
                    TeamLogo logo = team.getPrimaryLogo() != null ? team.getPrimaryLogo() : new TeamLogo();
                    logo.setId(id);
                    logo.setName(name);
                    logo.setPath(rawLogo.getPath());
                    logo.setStartYear(rawLogo.getStartYear());
                    logo.setEndYear(rawLogo.getEndYear());
                    logo.setTeam(team);
                    team.setPrimaryLogo(logo);
                } else {
                    TeamLogo logo = new TeamLogo();
                    logo.setId(id + "-hist-" + java.util.UUID.randomUUID().toString().substring(0, 8));
                    logo.setName(name);
                    logo.setPath(rawLogo.getPath());
                    logo.setStartYear(rawLogo.getStartYear());
                    logo.setEndYear(rawLogo.getEndYear());
                    logo.setTeam(team);
                    
                    if (team.getHistoricalLogos() == null) {
                        team.setHistoricalLogos(new java.util.ArrayList<>());
                    }
                    team.getHistoricalLogos().add(logo);
                }

                teamRepository.save(team);
                if (isNewTeam) addedCount++;
            }
            log.info("Successfully synced {} new teams.", addedCount);
        } catch (Exception e) {
            log.error("Failed to sync database: ", e);
            throw new RuntimeException("Sync failed", e);
        }
        return addedCount;
    }

    private String generateId(String name) {
        if (name == null)
            return "unknown";

        Map<String, String> teamIdMap = Map.ofEntries(
                Map.entry("ΑΟ ΠΑΝΑΘΗΝΑΙΚΟΣ", "panathinaikos"),
                Map.entry("ΑΕΚ", "aek"),
                Map.entry("ΠΑΟΚ", "paok"),
                Map.entry("ΣΦΠ ΟΛΥΜΠΙΑΚΟΣ", "olympiakos"),
                Map.entry("ΑΣ ΑΡΗΣ ΘΕΣΣΑΛΟΝΙΚΗΣ", "aris"),
                Map.entry("ΠΑΣ ΛΑΜΙΑ", "lamia"),
                Map.entry("ΟΦΗ", "ofi"),
                Map.entry("ΝΠΣ ΒΟΛΟΣ", "volos"),
                Map.entry("ΑΓΣ ΑΣΤΕΡΑΣ ΤΡΙΠΟΛΗΣ", "asteras-tripolis"),
                Map.entry("ΓΦΣ ΠΑΝΑΙΤΩΛΙΚΟΣ", "panetolikos"),
                Map.entry("ΑΠΣ ΑΤΡΟΜΗΤΟΣ ΑΘΗΝΩΝ", "atromitos"),
                Map.entry("ΜΓΣ ΠΑΝΣΕΡΡΑΪΚΟΣ", "panserraikos"),
                Map.entry("ΓΣ ΚΑΛΛΙΘΕΑ", "kallithea"),
                Map.entry("ΑΠΟ ΛΕΒΑΔΕΙΑΚΟΣ", "levadiakos"));

        String generatedId = teamIdMap.get(name);
        if (generatedId != null) {
            return generatedId;
        }

        return generateConsistentId(name);
    }

    private String generateConsistentId(String name) {
        String id = name.toLowerCase()
                .replaceAll("[\\p{InCombiningDiacriticalMarks}]", "")
                .replaceAll("[^a-z0-9α-ωά-ώ]+", "-")
                .replaceAll("^-+|-+$", "");

        id = id.replaceAll("^αο-", "")
                .replaceAll("^αε-", "ae-")
                .replaceAll("^ασ-", "as-")
                .replaceAll("^απσ-", "aps-")
                .replaceAll("^απο-", "apo-")
                .replaceAll("^γσ-", "gs-")
                .replaceAll("^γσσ-", "gss-")
                .replaceAll("^παε-", "pae-")
                .replaceAll("^παο-", "pao-")
                .replaceAll("^πασ-", "pas-")
                .replaceAll("^πσ-", "ps-")
                .replaceAll("^σφπ-", "sfp-")
                .replaceAll("^νπσ-", "nps-")
                .replaceAll("^μγσ-", "mgs-")
                .replaceAll("^μγσκ-", "mgsk-")
                .replaceAll("^οφπφ-", "ofpf-")
                .replaceAll("^γαμσ-", "gams-")
                .replaceAll("^γασ-", "gas-")
                .replaceAll("^γε-", "ge-")
                .replaceAll("^γπσ-", "gps-")
                .replaceAll("^αομ-", "aom-")
                .replaceAll("^ηρακλης-", "iraklis-")
                .replaceAll("^παναθηναικος", "panathinaikos")
                .replaceAll("^ολυμπιακος", "olympiakos")
                .replaceAll("^παοκ", "paok")
                .replaceAll("^αεκ", "aek")
                .replaceAll("^αρης", "aris")
                .replaceAll("^λαμια", "lamia")
                .replaceAll("^οφη", "ofi")
                .replaceAll("^βολος", "volos")
                .replaceAll("^αστερας-", "asteras-")
                .replaceAll("^παναιτωλικος", "panetolikos")
                .replaceAll("^ατρομητος", "atromitos")
                .replaceAll("^πανσερραικος", "panserraikos")
                .replaceAll("^καλλιθεα", "kallithea")
                .replaceAll("^λεβαδιακος", "levadiakos");

        id = id.replaceAll("-+", "-");
        return id;
    }
}
