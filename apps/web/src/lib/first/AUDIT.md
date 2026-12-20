# The last ferry · forecast audit

These are the 16 possible answer sequences. No player data was used. Rows have no assumed frequency.

0 means stopping to help. The first answer is a warm-up. Each other answer is scored against four forecasts made from earlier answers alone. The separate return ticket is excluded.

The personalized forecast has lower mean Brier loss than the scene prior in 4 sequences and lower loss than a simple preference estimate in 14. This count is not an estimate of player accuracy.

The frequency model uses a Jeffreys prior on a constant probability of helping. The mixture begins with equal weights on the three models. Each model’s weight is multiplied by the probability it gave the observed choice, then normalized for the following prediction. Only the personalized forecast is shown as ECHO’s guess.

## Mean Brier loss

Lower is better. Gain is scene loss minus personal loss. Negative values favor the scene prior.

| Choices | Scene | Personal | Frequency | Mixture | Gain |
|:---|---:|---:|---:|---:|---:|
| 0000 | 0.28549 | 0.16167 | 0.03530 | 0.11745 | 0.12382 |
| 0001 | 0.25402 | 0.26994 | 0.28530 | 0.27469 | -0.01591 |
| 0010 | 0.27189 | 0.27663 | 0.29919 | 0.28784 | -0.00474 |
| 0011 | 0.24042 | 0.28743 | 0.38252 | 0.29661 | -0.04701 |
| 0100 | 0.26216 | 0.27206 | 0.31771 | 0.28482 | -0.00990 |
| 0101 | 0.23069 | 0.27406 | 0.40104 | 0.28945 | -0.04337 |
| 0110 | 0.24856 | 0.30741 | 0.40104 | 0.30993 | -0.05885 |
| 0111 | 0.21709 | 0.20528 | 0.31771 | 0.24139 | 0.01181 |
| 1000 | 0.28549 | 0.26127 | 0.31771 | 0.28846 | 0.02422 |
| 1001 | 0.25402 | 0.31167 | 0.40104 | 0.31317 | -0.05764 |
| 1010 | 0.27189 | 0.31900 | 0.40104 | 0.32391 | -0.04711 |
| 1011 | 0.24042 | 0.26354 | 0.31771 | 0.27256 | -0.02311 |
| 1100 | 0.26216 | 0.30945 | 0.38252 | 0.31448 | -0.04730 |
| 1101 | 0.23069 | 0.24532 | 0.29919 | 0.26038 | -0.01463 |
| 1110 | 0.24856 | 0.27591 | 0.28530 | 0.27306 | -0.02735 |
| 1111 | 0.21709 | 0.11924 | 0.03530 | 0.09818 | 0.09785 |

## Total log loss in bits

Lower is better. Gain is scene loss minus personal loss. Negative values favor the scene prior.

| Choices | Scene | Personal | Frequency | Mixture | Gain |
|:---|---:|---:|---:|---:|---:|
| 0000 | 3.30785 | 2.21734 | 0.87072 | 1.79771 | 1.09051 |
| 0001 | 3.03465 | 3.18973 | 3.67807 | 3.27577 | -0.15508 |
| 0010 | 3.19006 | 3.23702 | 3.67807 | 3.35226 | -0.04696 |
| 0011 | 2.91686 | 3.33054 | 4.41504 | 3.42821 | -0.41368 |
| 0100 | 3.10554 | 3.19124 | 3.67807 | 3.30382 | -0.08570 |
| 0101 | 2.83235 | 3.20855 | 4.41504 | 3.34395 | -0.37620 |
| 0110 | 2.98775 | 3.51494 | 4.41504 | 3.52606 | -0.52719 |
| 0111 | 2.71456 | 2.60152 | 3.67807 | 2.92417 | 0.11304 |
| 1000 | 3.30785 | 3.10059 | 3.67807 | 3.34282 | 0.20726 |
| 1001 | 3.03465 | 3.54023 | 4.41504 | 3.55715 | -0.50558 |
| 1010 | 3.19006 | 3.60439 | 4.41504 | 3.65190 | -0.41433 |
| 1011 | 2.91686 | 3.11976 | 3.67807 | 3.20387 | -0.20289 |
| 1100 | 3.10554 | 3.52956 | 4.41504 | 3.58697 | -0.42402 |
| 1101 | 2.83235 | 2.96741 | 3.67807 | 3.11451 | -0.13506 |
| 1110 | 2.98775 | 3.29020 | 3.67807 | 3.29141 | -0.30245 |
| 1111 | 2.71456 | 1.81845 | 0.87072 | 1.61007 | 0.89610 |
