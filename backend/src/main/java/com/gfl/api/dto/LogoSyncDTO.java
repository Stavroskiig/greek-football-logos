package com.gfl.api.dto;

import com.gfl.api.model.Gender;
import com.gfl.api.model.Sport;
import lombok.Data;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class LogoSyncDTO {
    private String name;
    private String path;
    private String league;
    private Sport sport;
    private Gender gender;
    private Boolean isCurrent;
    private Integer startYear;
    private Integer endYear;
}
